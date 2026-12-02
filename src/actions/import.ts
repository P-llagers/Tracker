"use server";

import { revalidatePath } from "next/cache";
import { accessFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isOrderStatus, isTestStatus, RECEIVED_STATUSES } from "@/lib/constants";
import { formatPeso } from "@/lib/format";
import type { ImportRow } from "@/lib/import";
import { notifyTeam } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getItems, getMembers } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";

const MAX_ROWS = 2000;

const int = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max ? (v as number) : null);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Saves rows the browser parsed and the person reviewed. Every field is re-validated here. */
export async function importItems(
  projectId: number,
  rows: ImportRow[],
  options: { fileName: string; skipDuplicates: boolean },
): Promise<{ error?: string; imported?: number; skipped?: number }> {
  const a = await accessFor(projectId, "edit");
  if ("error" in a) return a;
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Nothing to import — select at least one row." };
  if (rows.length > MAX_ROWS) return { error: `Import at most ${MAX_ROWS} rows at a time.` };

  const memberIds = new Set((await getMembers(a.project.id)).map((m) => m.id));
  const existing = new Set((await getItems(a.project.id)).map((i) => i.name.trim().toLowerCase()));
  const now = new Date().toISOString();

  const records: Record<string, unknown>[] = [];
  let skipped = 0;
  for (const [i, r] of rows.entries()) {
    const name = str(r?.name, 200);
    if (!name) return { error: `Row ${i + 1} has no name.` };
    if (options.skipDuplicates && existing.has(name.toLowerCase())) {
      skipped++;
      continue;
    }
    const quantity = int(r.quantity, 100000);
    const unitPrice = int(r.unitPrice, 1_000_000_000);
    const shippingFee = int(r.shippingFee, 1_000_000_000);
    const quantityNeeded = r.quantityNeeded == null ? null : int(r.quantityNeeded, 100000);
    if (quantity == null || unitPrice == null || shippingFee == null || (r.quantityNeeded != null && quantityNeeded == null)) {
      return { error: `“${name}”: quantity and prices must be non-negative numbers.` };
    }
    if (!isOrderStatus(r.status) || !isTestStatus(r.testStatus)) return { error: `“${name}”: unknown status.` };
    const link = str(r.link, 1000);
    if (link && !/^https?:\/\/\S+$/i.test(link)) return { error: `“${name}”: the link isn't a web address.` };
    const paidBy = r.paidBy != null && memberIds.has(r.paidBy) ? r.paidBy : null;
    const assignedTo = r.assignedTo != null && memberIds.has(r.assignedTo) ? r.assignedTo : null;
    const tested = r.testStatus === "passed" || r.testStatus === "failed";

    existing.add(name.toLowerCase());
    records.push({
      project_id: a.project.id,
      name,
      category: str(r.category, 80),
      supplier: str(r.supplier, 120),
      link,
      quantity,
      quantity_needed: quantityNeeded,
      unit_price: unitPrice,
      shipping_fee: shippingFee,
      status: r.status,
      test_status: r.testStatus,
      test_notes: str(r.testNotes, 2000),
      notes: str(r.notes, 2000),
      paid_by: paidBy,
      assigned_to: assignedTo,
      created_by: a.me.id,
      ordered_at: r.status !== "to_order" ? now : null,
      received_at: RECEIVED_STATUSES.includes(r.status) ? now : null,
      tested_at: tested ? now : null,
      tested_by: tested ? a.me.id : null,
    });
  }

  for (let i = 0; i < records.length; i += 500) {
    must(await db().from("items").insert(records.slice(i, i + 500)), "importing components");
  }

  if (records.length) {
    const total = records
      .filter((r) => r.status !== "to_order")
      .reduce((s, r) => s + (r.quantity as number) * (r.unit_price as number) + (r.shipping_fee as number), 0);
    const file = str(options.fileName, 120) || "a spreadsheet";
    await logActivity({
      projectId: a.project.id,
      actorId: a.me.id,
      kind: "item.imported",
      message: `imported ${records.length} component${records.length === 1 ? "" : "s"} from ${file}`,
    });
    notifyTeam(a.project, "procurement", a.me, {
      subject: `${records.length} components imported`,
      heading: `${a.me.name} imported ${records.length} components`,
      rows: [
        ["From", file],
        ["Already bought", formatPeso(total)],
        ...(skipped ? [["Skipped (already listed)", String(skipped)] as [string, string]] : []),
      ],
      cta: { label: "See components", path: projectPath(a.project.id, "/items") },
    });
  }
  revalidatePath("/", "layout");
  return { imported: records.length, skipped };
}
