import "server-only";
import { connection } from "next/server";
import { computeFinance } from "./finance";
import { db, must } from "./supabase/server";
import { ATTACHMENTS_BUCKET } from "./supabase/env";
import { toActivity, toAttachment, toContribution, toItem, toMember, type Member } from "./types";

export async function getMembers() {
  const rows = must(await db().from("members").select("*").order("id"), "loading members");
  return rows.map(toMember);
}

export async function getItems() {
  const rows = must(await db().from("items").select("*").order("id"), "loading items");
  return rows.map(toItem);
}

export async function getItem(id: number) {
  await connection();
  const row = must(await db().from("items").select("*").eq("id", id).maybeSingle(), "loading item");
  return row ? toItem(row) : null;
}

export async function getContributions() {
  const rows = must(
    await db()
      .from("contributions")
      .select("*")
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
    "loading contributions",
  );
  return rows.map(toContribution);
}

export async function getActivity(opts: { limit?: number; itemId?: number } = {}) {
  let q = db().from("activity").select("*");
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
export async function getAttachments(itemId: number) {
  const rows = must(
    await db().from("attachments").select("*").eq("item_id", itemId).order("id"),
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
export async function getAttachmentCounts(): Promise<Record<number, number>> {
  const rows = must(await db().from("attachments").select("item_id"), "counting attachments") as { item_id: number }[];
  const counts: Record<number, number> = {};
  for (const r of rows) counts[Number(r.item_id)] = (counts[Number(r.item_id)] ?? 0) + 1;
  return counts;
}

export async function getOverview() {
  const [items, members, contributions] = await Promise.all([getItems(), getMembers(), getContributions()]);
  return { items, members, contributions, finance: computeFinance(items, members, contributions) };
}

export function memberNameMap(members: Member[]): Map<number, string> {
  return new Map(members.map((m) => [m.id, m.name]));
}

export async function hasAnyMember(): Promise<boolean> {
  await connection();
  const { count, error } = await db().from("members").select("id", { count: "exact", head: true });
  if (error) throw new Error(`Database error while checking setup: ${error.message}`);
  return (count ?? 0) > 0;
}
