"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accessFor, ensureAuthUser, isValidEmail, normalizeEmail, requireUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRole, roleLabel } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { notifyPerson, notifyPersonNow, notifyTeam } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getMembers } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";
import { hashToken, newToken } from "@/lib/tokens";
import { toInvite, toProject, type Invite, type Profile, type Project } from "@/lib/types";

export type InviteState = { error?: string; message?: string; ok?: number };

const INVITE_DAYS = 7;

function inviteEmail(project: Project, inviter: Profile, invite: Pick<Invite, "role" | "expiresAt">, token: string) {
  return {
    subject: `${inviter.name || inviter.email} invited you to join ${project.name}`,
    heading: `Join ${project.name}${project.teamName ? ` — ${project.teamName}` : ""}?`,
    body: [
      `${inviter.name || inviter.email} invited you to the project's tracker as ${roleLabel(invite.role).toLowerCase()}. It's where the team tracks components, expenses, testing and contributions.`,
      ...(project.title ? [`Project: ${project.title}`] : []),
      "Open the invitation to accept or decline. You'll sign in with this email address — no password needed.",
    ],
    rows: [["Invitation expires", formatDate(invite.expiresAt)] as [string, string]],
    cta: { label: "Accept or decline", path: `/invite/${token}` },
    footer: "If you weren't expecting this, you can ignore it — nothing happens unless you accept.",
  };
}

export async function inviteMember(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) return a;

  const email = normalizeEmail(fd.get("email"));
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const role = String(fd.get("role") ?? "member");
  const splitsCost = fd.get("splitsCost") === "on";
  if (!isValidEmail(email)) return { error: "Enter a valid email address." };
  if (!isRole(role)) return { error: "Pick a role." };

  const members = await getMembers(a.project.id);
  if (members.some((m) => m.email === email && m.active)) return { error: "That person is already in this project." };
  const { data: pending } = await db()
    .from("invites")
    .select("id")
    .eq("project_id", a.project.id)
    .eq("email", email)
    .eq("status", "pending")
    .maybeSingle();
  if (pending) return { error: "They already have a pending invite — use “Resend” below." };

  const token = newToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86400000).toISOString();
  must(
    await db().from("invites").insert({
      project_id: a.project.id,
      email,
      name,
      role,
      splits_cost: splitsCost,
      token_hash: hashToken(token),
      invited_by: a.user.id,
      expires_at: expiresAt,
    }),
    "creating the invite",
  );
  await ensureAuthUser(email);

  await logActivity({
    projectId: a.project.id,
    actorId: a.user.id,
    kind: "invite.sent",
    message: `invited ${name || email} as ${roleLabel(role).toLowerCase()}`,
  });
  const sent = await notifyPersonNow({ name, email }, a.project, inviteEmail(a.project, a.user, { role, expiresAt }, token));
  revalidatePath(projectPath(a.project.id, "/team"));
  return {
    ok: Date.now(),
    message: sent.ok
      ? `Invite sent to ${email}. They'll show as pending until they accept.`
      : `Invite created, but the email failed: ${sent.error}. Try “Resend”.`,
  };
}

export async function resendInvite(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) return a;
  const row = must(
    await db().from("invites").select("*").eq("id", Number(fd.get("inviteId"))).eq("project_id", a.project.id).maybeSingle(),
    "loading the invite",
  );
  if (!row || row.status !== "pending") return { error: "That invite is no longer pending." };

  // New link + fresh expiry; the old link stops working.
  const token = newToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86400000).toISOString();
  must(
    await db().from("invites").update({ token_hash: hashToken(token), expires_at: expiresAt }).eq("id", row.id),
    "refreshing the invite",
  );
  const invite = toInvite({ ...row, expires_at: expiresAt });
  const sent = await notifyPersonNow({ name: invite.name, email: invite.email }, a.project, inviteEmail(a.project, a.user, invite, token));
  revalidatePath(projectPath(a.project.id, "/team"));
  return sent.ok ? { message: `Sent again to ${invite.email}.` } : { error: `Email failed: ${sent.error}` };
}

export async function cancelInvite(fd: FormData) {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) throw new Error(a.error);
  const row = must(
    await db()
      .from("invites")
      .update({ status: "cancelled", responded_at: new Date().toISOString() })
      .eq("id", Number(fd.get("inviteId")))
      .eq("project_id", a.project.id)
      .eq("status", "pending")
      .select("email, name")
      .maybeSingle(),
    "cancelling the invite",
  );
  if (row) {
    await logActivity({ projectId: a.project.id, actorId: a.user.id, kind: "invite.cancelled", message: `cancelled the invite for ${row.name || row.email}` });
  }
  revalidatePath(projectPath(a.project.id, "/team"));
}

/** Accept or decline — from the email link (token) or from the home page (inviteId). */
export async function respondToInvite(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const user = await requireUser();
  const decision = fd.get("decision") === "accept" ? "accept" : "decline";
  const token = String(fd.get("token") ?? "");
  const inviteId = Number(fd.get("inviteId"));

  let query = db().from("invites").select("*, projects(*)");
  query = token ? query.eq("token_hash", hashToken(token)) : query.eq("id", inviteId);
  const row = must(await query.maybeSingle(), "loading the invite");
  if (!row) return { error: "This invitation link isn't valid anymore. Ask for a new one." };

  const invite = toInvite(row);
  const project = toProject(Array.isArray(row.projects) ? row.projects[0] : row.projects);
  if (invite.email !== user.email) {
    return { error: `This invite is for ${invite.email}, but you're signed in as ${user.email}. Sign out and sign in with the invited email.` };
  }
  if (invite.status !== "pending") return { error: `This invite was already ${invite.status}.` };
  if (new Date(invite.expiresAt).getTime() < Date.now()) return { error: "This invite has expired. Ask the project admin to resend it." };

  const now = new Date().toISOString();
  if (decision === "decline") {
    must(await db().from("invites").update({ status: "declined", responded_at: now }).eq("id", invite.id), "declining");
    await logActivity({ projectId: project.id, actorId: user.id, kind: "invite.declined", message: "declined the invitation" });
    if (invite.invitedBy) {
      const { data: inviter } = await db().from("profiles").select("name, email").eq("id", invite.invitedBy).maybeSingle();
      if (inviter) {
        notifyPerson(inviter, project, {
          subject: `${user.name || user.email} declined the invite`,
          heading: `${user.name || user.email} declined to join ${project.name}`,
          cta: { label: "View team", path: projectPath(project.id, "/team") },
        });
      }
    }
    revalidatePath("/", "layout");
    redirect("/");
  }

  // Accept: add (or re-activate) the membership with the invited role.
  const { data: existing } = await db()
    .from("project_members")
    .select("id")
    .eq("project_id", project.id)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (existing) {
    must(
      await db().from("project_members").update({ active: true, role: invite.role, splits_cost: invite.splitsCost }).eq("id", existing.id),
      "joining the project",
    );
  } else {
    must(
      await db().from("project_members").insert({ project_id: project.id, profile_id: user.id, role: invite.role, splits_cost: invite.splitsCost }),
      "joining the project",
    );
  }
  if (!user.name && invite.name) await db().from("profiles").update({ name: invite.name }).eq("id", user.id);
  must(await db().from("invites").update({ status: "accepted", responded_at: now }).eq("id", invite.id), "accepting");

  const displayName = user.name || invite.name || user.email;
  await logActivity({ projectId: project.id, actorId: user.id, kind: "member.joined", message: `joined the project as ${roleLabel(invite.role).toLowerCase()}` });
  notifyTeam(
    project,
    "team",
    { id: user.id },
    {
      subject: `${displayName} joined ${project.name}`,
      heading: `${displayName} accepted the invite`,
      rows: [
        ["Role", roleLabel(invite.role)],
        ["Shares costs", invite.splitsCost ? "Yes — the cost split now includes them" : "No"],
      ],
      cta: { label: "View team", path: projectPath(project.id, "/team") },
    },
  );
  revalidatePath("/", "layout");
  redirect(projectPath(project.id, "?joined=1"));
}
