"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accessFor, requireUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { formatPeso, parsePeso } from "@/lib/format";
import { notifyTeam } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getMembers } from "@/lib/queries";
import { ATTACHMENTS_BUCKET } from "@/lib/supabase/env";
import { db, must } from "@/lib/supabase/server";

export type ProjectState = { error?: string; message?: string; ok?: number };

function readProjectForm(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim().slice(0, 40);
  const title = String(fd.get("title") ?? "").trim().slice(0, 250);
  const teamName = String(fd.get("teamName") ?? "").trim().slice(0, 80);
  const budget = parsePeso(fd.get("budget"));
  if (!name) return { error: "Give the project a short name, e.g. AGOS." };
  if (budget === null) return { error: "Budget should be a number like 8000, or blank for none." };
  return { name, title, teamName, budget };
}

export async function createProject(_prev: ProjectState, fd: FormData): Promise<ProjectState> {
  const user = await requireUser();
  const form = readProjectForm(fd);
  if ("error" in form) return form;

  const project = must(
    await db()
      .from("projects")
      .insert({ name: form.name, title: form.title, team_name: form.teamName, budget: form.budget, created_by: user.id })
      .select("id")
      .single(),
    "creating the project",
  ) as { id: number };
  const projectId = Number(project.id);

  must(
    await db().from("project_members").insert({ project_id: projectId, profile_id: user.id, role: "admin", splits_cost: true }),
    "adding you to the project",
  );
  await logActivity({ projectId, actorId: user.id, kind: "project.created", message: `created the project ${form.name}` });

  revalidatePath("/", "layout");
  redirect(projectPath(projectId, "?new=1"));
}

export async function updateProject(_prev: ProjectState, fd: FormData): Promise<ProjectState> {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) return a;
  const form = readProjectForm(fd);
  if ("error" in form) return form;

  must(
    await db()
      .from("projects")
      .update({ name: form.name, title: form.title, team_name: form.teamName, budget: form.budget })
      .eq("id", a.project.id),
    "saving the project",
  );
  await logActivity({
    projectId: a.project.id,
    actorId: a.user.id,
    kind: "project.updated",
    message: `updated project settings${form.budget ? ` (budget ${formatPeso(form.budget)})` : ""}`,
  });
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

export async function deleteProject(_prev: ProjectState, fd: FormData): Promise<ProjectState> {
  const a = await accessFor(fd.get("projectId"), "admin");
  if ("error" in a) return a;
  if (String(fd.get("confirm") ?? "").trim() !== a.project.name) {
    return { error: `Type the project name “${a.project.name}” exactly to confirm.` };
  }

  // Remove stored files first; the database rows cascade with the project.
  const files = must(
    await db().from("attachments").select("path").eq("project_id", a.project.id),
    "loading attachments",
  ) as { path: string }[];
  for (let i = 0; i < files.length; i += 100) {
    await db().storage.from(ATTACHMENTS_BUCKET).remove(files.slice(i, i + 100).map((f) => f.path));
  }
  must(await db().from("projects").delete().eq("id", a.project.id), "deleting the project");

  revalidatePath("/", "layout");
  redirect("/?deleted=1");
}

export async function leaveProject(_prev: ProjectState, fd: FormData): Promise<ProjectState> {
  const a = await accessFor(fd.get("projectId"), "view");
  if ("error" in a) return a;
  const members = await getMembers(a.project.id);
  const otherAdmins = members.filter((m) => m.role === "admin" && m.active && m.id !== a.me.id);
  if (a.me.role === "admin" && otherAdmins.length === 0) {
    return { error: "You're the only admin. Make someone else an admin first, or delete the project." };
  }

  // Deactivate rather than delete, so their payments and history stay correct.
  must(
    await db().from("project_members").update({ active: false }).eq("id", a.me.membershipId),
    "leaving the project",
  );
  await logActivity({ projectId: a.project.id, actorId: a.me.id, kind: "member.left", message: "left the project" });
  notifyTeam(a.project, "team", a.me, {
    subject: `${a.me.name} left the project`,
    heading: `${a.me.name} left ${a.project.name}`,
    body: [
      a.me.splitsCost
        ? "They're still counted in the cost split until an admin turns off “Shares costs” for them on the Team page."
        : "They weren't part of the cost split.",
    ],
    cta: { label: "View team", path: projectPath(a.project.id, "/team") },
  });
  revalidatePath("/", "layout");
  redirect("/");
}
