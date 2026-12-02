"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteAttachment, finishUpload, prepareUpload } from "@/actions/attachments";
import { ATTACHMENTS_BUCKET } from "@/lib/supabase/env";
import { browserClient } from "@/lib/supabase/browser";
import type { Attachment } from "@/lib/types";
import { SubmitButton } from "@/components/form-bits";
import { IconPaperclip, IconPlus, IconTrash } from "@/components/icons";
import { Card, Empty } from "@/components/ui";

type FileWithUrl = Attachment & { url: string | null };

/** Shrinks phone photos (often 3–8 MB) to ~1600px JPEGs before uploading. */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function prettySize(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function Attachments({
  projectId,
  itemId,
  files,
  editable,
  names,
}: {
  projectId: number;
  itemId: number;
  files: FileWithUrl[];
  editable: boolean;
  names: Record<number, string>;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    try {
      for (const original of Array.from(list)) {
        setBusy(`Uploading ${original.name}…`);
        const file = await shrinkImage(original);
        const contentType = file.type || "application/octet-stream";
        const prep = await prepareUpload(projectId, itemId, file.name, contentType, file.size);
        if ("error" in prep) throw new Error(prep.error);
        const { error: upErr } = await browserClient()
          .storage.from(ATTACHMENTS_BUCKET)
          .uploadToSignedUrl(prep.path, prep.token, file, { contentType });
        if (upErr) throw new Error(upErr.message);
        const done = await finishUpload(projectId, itemId, prep.path, file.name, contentType, file.size);
        if (done.error) throw new Error(done.error);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Card
      title="Receipts & photos"
      action={
        editable ? (
          <>
            <input
              ref={input}
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="sr-only"
              id="attach-input"
              onChange={(e) => upload(e.target.files)}
            />
            <label htmlFor="attach-input" className={`btn btn-secondary btn-sm ${busy ? "pointer-events-none opacity-60" : ""}`}>
              <IconPlus size={14} /> Add
            </label>
          </>
        ) : null
      }
    >
      {busy ? <p className="px-4 pt-3 text-sm text-muted">{busy}</p> : null}
      {error ? <p className="mx-4 mt-3 rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">{error}</p> : null}
      {files.length ? (
        <ul className="grid grid-cols-2 gap-2 p-3">
          {files.map((f) => {
            const isImage = f.contentType.startsWith("image/");
            return (
              <li key={f.id} className="group relative overflow-hidden rounded-lg border border-border bg-surface-2">
                <a href={f.url ?? "#"} target="_blank" rel="noreferrer" className="block" title={f.fileName}>
                  {isImage && f.url ? (
                    <img src={f.url} alt={f.fileName} className="aspect-square w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex aspect-square flex-col items-center justify-center gap-1 p-2 text-center">
                      <IconPaperclip size={22} className="text-muted" />
                      <span className="line-clamp-2 text-xs font-semibold break-all">{f.fileName}</span>
                    </div>
                  )}
                </a>
                <div className="px-2 py-1 text-[11px] text-muted">
                  {prettySize(f.size)}
                  {f.uploadedBy ? ` · ${names[f.uploadedBy] ?? ""}` : ""}
                </div>
                {editable ? (
                  <form action={deleteAttachment} className="absolute top-1 right-1">
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="id" value={f.id} />
                    <SubmitButton
                      className="btn btn-sm bg-surface/90 p-1.5 text-bad-fg shadow"
                      pendingText="…"
                      confirm={`Remove ${f.fileName}?`}
                    >
                      <IconTrash size={14} />
                      <span className="sr-only">Remove {f.fileName}</span>
                    </SubmitButton>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>{editable ? "Attach receipts, order screenshots or photos of the part." : "No files attached."}</Empty>
      )}
    </Card>
  );
}
