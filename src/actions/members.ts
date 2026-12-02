"use server";

import { revalidatePath } from "next/cache";
import { ADMIN_ERROR, ensureAuthUser, findMemberByEmail, isAdmin, isValidEmail, normalizeEmail, requireMember } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRole, roleLabel } from "@/lib/constants";
import { notifyMemberNow, notifyTeam } from "@/lib/notify";
import { getMembers } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";
import type { Member } from "@/lib/types";

export type MemberState = { error?: string; message?: string; ok?: number };

function inviteMessage(inviter: Member, role: string) {
  return {
    subject: `${inviter.name} added you to the thesis tracker`,
    heading: "You've been added to the team tracker",
    body: [
      `${inviter.name} gave you ${roleLabel(role).toLowerCase()} access to the team's tracker for components, expenses, testing and contributions.`,
      "Sign in with this email address — you'll get a one-time code, no password needed.",
    ],
    cta: { label: "Sign in", path: "/login" },
  };
}

export async function addMember(_prev: MemberState, fd: FormData): Promise<MemberState> {
  const me = await requireMember();
  if (!isAdmin(me)) return { error: ADMIN_ERROR };

  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const email = normalizeEmail(fd.get("email"));
  const role = String(fd.get("role") ?? "member");
  const splitsCost = fd.get("splitsCost") === "on";
  if (!name) return { error: "Enter their name." };
  if (!isValidEmail(email)) return { error: "Enter a valid email address." };
  if (!isRole(role)) return { error: "Pick a role." };
  if (await findMemberByEmail(email)) return { error: "Someone with that email is already on the team." };

  const inserted = must(
    await db().from("members").insert({ name, email, role, splits_cost: splitsCost }).select("id").single(),
    "adding the member",
  ) as { id: number };
  await ensureAuthUser(email);

  await logActivity({ actorId: me.id, kind: "member.added", message: `added ${name} as ${roleLabel(role).toLowerCase()}` });
  notifyTeam(
    "team",
    me,
    {
      subject: `${name} joined the team`,
      heading: `${me.name} added ${name}`,
      rows: [
        ["Role", roleLabel(role)],
        ["Shares costs", splitsCost ? "Yes — the split changes" : "No"],
      ],
      cta: { label: "View team", path: "/team" },
    },
    { skipIds: [Number(inserted.id)] },
  );

  const sent = await notifyMemberNow({ name, email }, inviteMessage(me, role));
  revalidatePath("/", "layout");
  return {
    ok: Date.now(),
    message: sent.ok ? `${name} was added and emailed an invite.` : `${name} was added, but the invite email failed: ${sent.error}`,
  };
}

export async function updateMember(_prev: MemberState, fd: FormData): Promise<MemberState> {
  const me = await requireMember();
  const id = Number(fd.get("id"));
  const members = await getMembers();
  const target = members.find((m) => m.id === id);
  if (!target) return { error: "Member not found." };

  const isSelf = target.id === me.id;
  if (!isAdmin(me)) return { error: ADMIN_ERROR };

  const name = String(fd.get("name") ?? "").trim().slice(0, 80) || target.name;
  const role = String(fd.get("role") ?? target.role);
  const splitsCost = fd.get("splitsCost") === "on";
  const active = fd.get("active") === "on";
  if (!isRole(role)) return { error: "Pick a role." };

  const activeAdmins = members.filter((m) => m.role === "admin" && m.active);
  const losesAdmin = target.role === "admin" && target.active && (role !== "admin" || !active);
  if (losesAdmin && activeAdmins.length <= 1) return { error: "The team needs at least one active admin." };
  if (isSelf && !active) return { error: "You can't deactivate yourself." };

  must(
    await db().from("members").update({ name, role, splits_cost: splitsCost, active }).eq("id", id),
    "saving the member",
  );

  const changes: string[] = [];
  if (name !== target.name) changes.push(`renamed to ${name}`);
  if (role !== target.role) changes.push(`role ${roleLabel(target.role)} → ${roleLabel(role)}`);
  if (splitsCost !== target.splitsCost) changes.push(splitsCost ? "now shares costs" : "no longer shares costs");
  if (active !== target.active) changes.push(active ? "reactivated" : "deactivated");
  if (changes.length) {
    await logActivity({ actorId: me.id, kind: "member.updated", message: `updated ${target.name}: ${changes.join(", ")}` });
    if (active !== target.active || splitsCost !== target.splitsCost) {
      notifyTeam("team", me, {
        subject: `Team update: ${target.name}`,
        heading: `${me.name} updated ${target.name}`,
        body: [changes.join(", ") + "."],
        cta: { label: "View team", path: "/team" },
      });
    }
  }
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

export async function resendInvite(_prev: MemberState, fd: FormData): Promise<MemberState> {
  const me = await requireMember();
  if (!isAdmin(me)) return { error: ADMIN_ERROR };
  const target = (await getMembers()).find((m) => m.id === Number(fd.get("id")));
  if (!target) return { error: "Member not found." };
  const sent = await notifyMemberNow(target, inviteMessage(me, target.role));
  return sent.ok ? { message: `Invite re-sent to ${target.email}.` } : { error: `Email failed: ${sent.error}` };
}
