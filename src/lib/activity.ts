import "server-only";
import { db } from "./supabase/server";

/** Records who did what in a project. Never throws — a logging hiccup shouldn't undo the change. */
export async function logActivity(entry: {
  projectId: number;
  actorId: number | null;
  kind: string;
  message: string;
  itemId?: number | null;
}) {
  const { error } = await db().from("activity").insert({
    project_id: entry.projectId,
    actor_id: entry.actorId,
    item_id: entry.itemId ?? null,
    kind: entry.kind,
    message: entry.message,
  });
  if (error) console.error("Failed to write activity log:", error.message);
}
