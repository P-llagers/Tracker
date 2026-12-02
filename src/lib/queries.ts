import "server-only";
import { connection } from "next/server";
import { computeFinance } from "./finance";
import { db, must } from "./supabase/server";
import { ATTACHMENTS_BUCKET } from "./supabase/env";
import {
  toActivity,
  toAttachment,
  toContribution,
  toInvite,
  toItem,
  toMember,
  toProject,
  type Member,
  type Project,
  type Role,
} from "./types";

/* Every function takes a projectId and only returns that project's rows.
   Callers must have checked access first (requireProject / getAccess). */

export async function getMembers(projectId: number) {
  const rows = must(
    await db().from("project_members").select("*, profiles(*)").eq("project_id", projectId).order("id"),
    "loading members",
  );
  return rows.map(toMember);
}

export async function getItems(projectId: number) {
  const rows = must(await db().from("items").select("*").eq("project_id", projectId).order("id"), "loading items");
  return rows.map(toItem);
}

export async function getItem(projectId: number, id: number) {
  await connection();
  if (!Number.isInteger(id)) return null;
  const row = must(
    await db().from("items").select("*").eq("project_id", projectId).eq("id", id).maybeSingle(),
    "loading item",
  );
  return row ? toItem(row) : null;
}

export async function getContributions(projectId: number) {
  const rows = must(
    await db()
      .from("contributions")
      .select("*")
      .eq("project_id", projectId)
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
    "loading contributions",
  );
  return rows.map(toContribution);
}

export async function getActivity(projectId: number, opts: { limit?: number; itemId?: number } = {}) {
  let q = db().from("activity").select("*").eq("project_id", projectId);
  if (opts.itemId != null) q = q.eq("item_id", opts.itemId);
  const rows = must(
    await q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(opts.limit ?? 50),
    "loading activity",
  );
  return rows.map(toActivity);
}

/** Attachments for one item, each with a short-lived signed URL for viewing. */
export async function getAttachments(projectId: number, itemId: number) {
  const rows = must(
    await db().from("attachments").select("*").eq("project_id", projectId).eq("item_id", itemId).order("id"),
    "loading attachments",
  ).map(toAttachment);
  if (!rows.length) return [];
  const { data: signed } = await db()
    .storage.from(ATTACHMENTS_BUCKET)
    .createSignedUrls(
      rows.map((r) => r.path),
      60 * 60,
    );
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return rows.map((r) => ({ ...r, url: urlByPath.get(r.path) ?? null }));
}

/** item id → number of attachments, for the list view. */
export async function getAttachmentCounts(projectId: number): Promise<Record<number, number>> {
  const rows = must(
    await db().from("attachments").select("item_id").eq("project_id", projectId),
    "counting attachments",
  ) as { item_id: number }[];
  const counts: Record<number, number> = {};
  for (const r of rows) counts[Number(r.item_id)] = (counts[Number(r.item_id)] ?? 0) + 1;
  return counts;
}

export async function getOverview(projectId: number) {
  const [items, members, contributions] = await Promise.all([
    getItems(projectId),
    getMembers(projectId),
    getContributions(projectId),
  ]);
  return { items, members, contributions, finance: computeFinance(items, members, contributions) };
}

export function memberNameMap(members: Member[]): Map<number, string> {
  return new Map(members.map((m) => [m.id, m.name]));
}

// ── Cross-project views for the home page ─────────────────────────────────

export type ProjectSummary = {
  project: Project;
  role: Role;
  memberCount: number;
  itemCount: number;
  receivedCount: number;
  spent: number;
};

/** All projects the person is an active member of, with a few headline numbers. */
export async function getMyProjects(profileId: number): Promise<ProjectSummary[]> {
  await connection();
  const memberships = must(
    await db()
      .from("project_members")
      .select("project_id, role, projects(*)")
      .eq("profile_id", profileId)
      .eq("active", true),
    "loading your projects",
  ) as { project_id: number; role: Role; projects: Record<string, unknown> | Record<string, unknown>[] }[];
  if (!memberships.length) return [];

  const ids = memberships.map((m) => Number(m.project_id));
  const [items, members] = await Promise.all([
    db().from("items").select("project_id, status, quantity, unit_price, shipping_fee").in("project_id", ids),
    db().from("project_members").select("project_id").in("project_id", ids).eq("active", true),
  ]);
  const itemRows = must(items, "loading project totals") as {
    project_id: number;
    status: string;
    quantity: number;
    unit_price: number;
    shipping_fee: number;
  }[];
  const memberRows = must(members, "loading project members") as { project_id: number }[];

  return memberships
    .map((m) => {
      const pid = Number(m.project_id);
      const mine = itemRows.filter((i) => Number(i.project_id) === pid);
      const projectRow = Array.isArray(m.projects) ? m.projects[0] : m.projects;
      return {
        project: toProject(projectRow),
        role: m.role,
        memberCount: memberRows.filter((r) => Number(r.project_id) === pid).length,
        itemCount: mine.length,
        receivedCount: mine.filter((i) => i.status === "delivered" || i.status === "bought_in_store").length,
        spent: mine
          .filter((i) => i.status !== "to_order")
          .reduce((s, i) => s + i.quantity * i.unit_price + i.shipping_fee, 0),
      };
    })
    .sort((a, b) => b.project.id - a.project.id);
}

export type PendingInvite = ReturnType<typeof toInvite> & { project: Project; inviterName: string };

/** Pending, unexpired invites addressed to this email (any project). */
export async function getInvitesForEmail(email: string): Promise<PendingInvite[]> {
  await connection();
  const rows = must(
    await db()
      .from("invites")
      .select("*, projects(*), inviter:profiles!invites_invited_by_fkey(name, email)")
      .eq("email", email)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("id", { ascending: false }),
    "loading invites",
  );
  return rows.map((r) => {
    const projectRow = Array.isArray(r.projects) ? r.projects[0] : r.projects;
    const inviter = Array.isArray(r.inviter) ? r.inviter[0] : r.inviter;
    return {
      ...toInvite(r),
      project: toProject(projectRow),
      inviterName: inviter?.name || inviter?.email || "Someone",
    };
  });
}

/** Pending invites of one project (for the Team page). */
export async function getProjectInvites(projectId: number) {
  const rows = must(
    await db()
      .from("invites")
      .select("*")
      .eq("project_id", projectId)
      .eq("status", "pending")
      .order("id", { ascending: false }),
    "loading invites",
  );
  return rows.map(toInvite);
}

/** Just id + name of the person's active projects (for the project switcher). */
export async function getMyProjectRefs(profileId: number): Promise<{ id: number; name: string }[]> {
  const rows = must(
    await db().from("project_members").select("projects(id, name)").eq("profile_id", profileId).eq("active", true),
    "loading your projects",
  ) as { projects: { id: number; name: string } | { id: number; name: string }[] }[];
  return rows
    .map((r) => (Array.isArray(r.projects) ? r.projects[0] : r.projects))
    .filter(Boolean)
    .map((p) => ({ id: Number(p.id), name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
