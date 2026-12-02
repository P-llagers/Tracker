import { getAccess } from "@/lib/auth";
import { missingConfig } from "@/components/config-check";
import { orderStatus, testStatus } from "@/lib/constants";
import { itemCost } from "@/lib/finance";
import { getContributions, getItems, getMembers, memberNameMap } from "@/lib/queries";

function csv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    // Neutralise spreadsheet formulas and quote anything with separators.
    const isNumber = /^-?\d+(\.\d+)?$/.test(s);
    const safe = /^[=+\-@]/.test(s) && !isNumber ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // BOM so Excel opens ₱ and µ correctly.
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const peso = (centavos: number) => (centavos / 100).toFixed(2);

export async function GET(_req: Request, { params }: { params: Promise<{ projectId: string; kind: string }> }) {
  if (missingConfig().length) return new Response("Supabase is not configured yet.", { status: 503 });
  const { projectId, kind } = await params;
  const access = await getAccess(projectId);
  if (!access) return new Response("Not found or no access.", { status: 404 });
  const { project } = access;
  const members = await getMembers(project.id);
  const names = memberNameMap(members);
  const date = new Date().toISOString().slice(0, 10);

  let body: string;
  if (kind === "items") {
    const items = await getItems(project.id);
    body = csv([
      ["Item", "Category", "Supplier", "Link", "Qty", "Qty needed", "Unit price (PHP)", "Shipping (PHP)", "Total (PHP)", "Order status", "Test result", "Test notes", "Paid by", "In charge", "Notes"],
      ...items.map((i) => [
        i.name,
        i.category,
        i.supplier,
        i.link,
        i.quantity,
        i.quantityNeeded ?? "",
        peso(i.unitPrice),
        peso(i.shippingFee),
        peso(itemCost(i)),
        orderStatus(i.status).label,
        testStatus(i.testStatus).label,
        i.testNotes,
        i.paidBy ? (names.get(i.paidBy) ?? "") : "Common fund",
        i.assignedTo ? (names.get(i.assignedTo) ?? "") : "",
        i.notes,
      ]),
    ]);
  } else if (kind === "contributions") {
    const rows = await getContributions(project.id);
    body = csv([
      ["Date", "Member", "Type", "Amount (PHP)", "Note", "Recorded by"],
      ...rows.map((c) => [
        c.date,
        names.get(c.memberId) ?? "",
        c.kind === "refund" ? "Refund" : "Contribution",
        peso(c.kind === "refund" ? -c.amount : c.amount),
        c.note,
        c.recordedBy ? (names.get(c.recordedBy) ?? "") : "",
      ]),
    ]);
  } else {
    return new Response("Not found", { status: 404 });
  }

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${project.name.replace(/[^w-]+/g, "_")}-${kind}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
