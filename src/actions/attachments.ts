"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { accessFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { itemPath } from "@/lib/paths";
import { getItem } from "@/lib/queries";
import { ATTACHMENTS_BUCKET } from "@/lib/supabase/env";
import { db } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|webp|gif|heic|heif)|application\/pdf)$/;

const folder = (projectId: number, itemId: number) => `projects/${projectId}/items/${itemId}/`;

/**
 * Step 1 of an upload: hand the browser a one-time signed URL so the file goes straight
 * to Supabase Storage (avoids the ~4.5 MB request limit on Vercel functions).
 */
export async function prepareUpload(
  projectId: number,
  itemId: number,
  fileName: string,
  contentType: string,
  size: number,
): Promise<{ path: string; token: string } | { error: string }> {
  const a = await accessFor(projectId, "edit");
  if ("error" in a) return a;
  if (!ALLOWED.test(contentType)) return { error: "Only photos (JPG, PNG, WebP, HEIC) and PDFs can be attached." };
  if (size > MAX_BYTES) return { error: "Files must be 10 MB or smaller." };
  if (!(await getItem(a.project.id, itemId))) return { error: "This component no longer exists." };

  const safe = fileName.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
  const path = `${folder(a.project.id, itemId)}${crypto.randomUUID()}-${safe}`;
  const { data, error } = await db().storage.from(ATTACHMENTS_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: `Storage error: ${error?.message ?? "no upload URL"}. Did you run supabase/schema.sql?` };
  return { path, token: data.token };
}

/** Step 2: after the browser finished uploading, record it. */
export async function finishUpload(
  projectId: number,
  itemId: number,
  path: string,
  fileName: string,
  contentType: string,
  size: number,
): Promise<{ error?: string }> {
  const a = await accessFor(projectId, "edit");
  if ("error" in a) return a;
  if (!path.startsWith(folder(a.project.id, itemId)) || path.includes("..")) return { error: "Invalid upload." };

  const { data: exists } = await db().storage.from(ATTACHMENTS_BUCKET).exists(path);
  if (!exists) return { error: "The upload didn't finish — please try again." };

  const item = await getItem(a.project.id, itemId);
  if (!item) {
    await db().storage.from(ATTACHMENTS_BUCKET).remove([path]);
    return { error: "This component was deleted while uploading." };
  }

  const { error } = await db().from("attachments").insert({
    project_id: a.project.id,
    item_id: itemId,
    path,
    file_name: fileName.slice(0, 200),
    content_type: contentType,
    size,
    uploaded_by: a.me.id,
  });
  if (error) return { error: `Database error: ${error.message}` };

  const what = contentType === "application/pdf" ? "a PDF" : "a photo";
  await logActivity({ projectId: a.project.id, actorId: a.me.id, itemId, kind: "item.attachment", message: `attached ${what} to ${item.name}` });
  revalidatePath(itemPath(a.project.id, itemId));
  return {};
}

export async function deleteAttachment(fd: FormData) {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) throw new Error(a.error);
  const { data: row } = await db()
    .from("attachments")
    .select("id, item_id, path, file_name")
    .eq("project_id", a.project.id)
    .eq("id", Number(fd.get("id")))
    .maybeSingle();
  if (!row) return;

  await db().storage.from(ATTACHMENTS_BUCKET).remove([row.path]);
  await db().from("attachments").delete().eq("id", row.id);
  const item = await getItem(a.project.id, Number(row.item_id));
  await logActivity({
    projectId: a.project.id,
    actorId: a.me.id,
    itemId: Number(row.item_id),
    kind: "item.attachment",
    message: `removed ${row.file_name} from ${item?.name ?? "a component"}`,
  });
  revalidatePath(itemPath(a.project.id, Number(row.item_id)));
}
