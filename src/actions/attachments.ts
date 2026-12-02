"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { canEdit, requireMember, VIEWER_ERROR } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { getItem } from "@/lib/queries";
import { ATTACHMENTS_BUCKET } from "@/lib/supabase/env";
import { db } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|webp|gif|heic|heif)|application\/pdf)$/;

/**
 * Step 1 of an upload: hand the browser a one-time signed URL so the file goes straight
 * to Supabase Storage (avoids the ~4.5 MB request limit on Vercel functions).
 */
export async function prepareUpload(
  itemId: number,
  fileName: string,
  contentType: string,
  size: number,
): Promise<{ path: string; token: string } | { error: string }> {
  const me = await requireMember();
  if (!canEdit(me)) return { error: VIEWER_ERROR };
  if (!ALLOWED.test(contentType)) return { error: "Only photos (JPG, PNG, WebP, HEIC) and PDFs can be attached." };
  if (size > MAX_BYTES) return { error: "Files must be 10 MB or smaller." };
  if (!(await getItem(itemId))) return { error: "This component no longer exists." };

  const safe = fileName.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
  const path = `items/${itemId}/${crypto.randomUUID()}-${safe}`;
  const { data, error } = await db().storage.from(ATTACHMENTS_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: `Storage error: ${error?.message ?? "no upload URL"}. Did you run supabase/schema.sql?` };
  return { path, token: data.token };
}

/** Step 2: after the browser finished uploading, record it. */
export async function finishUpload(
  itemId: number,
  path: string,
  fileName: string,
  contentType: string,
  size: number,
): Promise<{ error?: string }> {
  const me = await requireMember();
  if (!canEdit(me)) return { error: VIEWER_ERROR };
  if (!path.startsWith(`items/${itemId}/`)) return { error: "Invalid upload." };

  const { data: exists } = await db().storage.from(ATTACHMENTS_BUCKET).exists(path);
  if (!exists) return { error: "The upload didn't finish — please try again." };

  const item = await getItem(itemId);
  if (!item) {
    await db().storage.from(ATTACHMENTS_BUCKET).remove([path]);
    return { error: "This component was deleted while uploading." };
  }

  const { error } = await db()
    .from("attachments")
    .insert({ item_id: itemId, path, file_name: fileName.slice(0, 200), content_type: contentType, size, uploaded_by: me.id });
  if (error) return { error: `Database error: ${error.message}` };

  const what = contentType === "application/pdf" ? "a PDF" : "a photo";
  await logActivity({ actorId: me.id, itemId, kind: "item.attachment", message: `attached ${what} to ${item.name}` });
  revalidatePath(`/items/${itemId}`);
  return {};
}

export async function deleteAttachment(fd: FormData) {
  const me = await requireMember();
  if (!canEdit(me)) throw new Error(VIEWER_ERROR);
  const id = Number(fd.get("id"));
  const { data: row } = await db().from("attachments").select("id, item_id, path, file_name").eq("id", id).maybeSingle();
  if (!row) return;

  await db().storage.from(ATTACHMENTS_BUCKET).remove([row.path]);
  await db().from("attachments").delete().eq("id", id);
  const item = await getItem(Number(row.item_id));
  await logActivity({
    actorId: me.id,
    itemId: Number(row.item_id),
    kind: "item.attachment",
    message: `removed ${row.file_name} from ${item?.name ?? "a component"}`,
  });
  revalidatePath(`/items/${row.item_id}`);
}
