"use server";

import { revalidatePath } from "next/cache";
import { accessFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRole, roleLabel } from "@/lib/constants";
import { notifyTeam } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getMembers } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";

export type MemberState = { error?: string; message?: string; ok?: number };

/** Admin changes someone's role, cost sharing or active status in this project. */
export async function updateMember(_prev: MemberState, fd: FormData): Promise<MemberState> {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) return a;

  const members = await getMembers(a.project.id);
  const target = members.find((m) => m.membershipId === Number(fd.get("membershipId")));
  if (!target) return { error: "Member not found." };

  const isSelf = target.id === a.me.id;
  const role = String(fd.get("role") ?? target.role);
  const splitsCost = fd.get("splitsCost") === "on";
  const active = isSelf ? true : fd.get("active") === "on";
  if (!isRole(role)) return { error: "Pick a role." };

  const activeAdmins = members.filter((m) => m.role === "admin" && m.active);
  const losesAdmin = target.role === "admin" && target.active && (role !== "admin" || !active);
  if (losesAdmin && activeAdmins.length <= 1) return { error: "The project needs at least one active admin." };

  must(
    await db().from("project_members").update({ role, splits_cost: splitsCost, active }).eq("id", target.membershipId),
    "saving the member",
  );

  const changes: string[] = [];
  if (role !== target.role) changes.push(`role ${roleLabel(target.role)} → ${roleLabel(role)}`);
  if (splitsCost !== target.splitsCost) changes.push(splitsCost ? "now shares costs" : "no longer shares costs");
  if (active !== target.active) changes.push(active ? "re-activated" : "removed from the project");
  if (changes.length) {
    await logActivity({
      projectId: a.project.id,
      actorId: a.me.id,
      kind: "member.updated",
      message: `updated ${target.name}: ${changes.join(", ")}`,
    });
    if (active !== target.active || splitsCost !== target.splitsCost) {
      notifyTeam(a.project, "team", a.me, {
        subject: `Team update: ${target.name}`,
        heading: `${a.me.name} updated ${target.name}`,
        body: [changes.join(", ") + "."],
        cta: { label: "View team", path: projectPath(a.project.id, "/team") },
      });
    }
  }
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}
