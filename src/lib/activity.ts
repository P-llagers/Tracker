import "server-only";
import { db } from "./supabase/server";

/** Records who did what. Never throws — a logging hiccup shouldn't undo the user's change. */
export async function logActivity(entry: { actorId: number | null; kind: string; message: string; itemId?: number | null }) {
  const { error } = await db().from("activity").insert({
    actor_id: entry.actorId,
    item_id: entry.itemId ?? null,
    kind: entry.kind,
    message: entry.message,
  });
  if (error) console.error("Failed to write activity log:", error.message);
}
