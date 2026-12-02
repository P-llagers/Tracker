/**
 * Turns a spreadsheet (CSV text or rows read from .xlsx) into components.
 * Pure functions — used in the browser for the preview and re-checked on the server.
 */

export type Cell = string | number | boolean | Date | null | undefined;

export const IMPORT_FIELDS = [
  { key: "name", label: "Item name", required: true, synonyms: ["item name", "item", "items", "component", "components", "component name", "name", "part", "part name", "parts", "material", "materials", "product", "description"] },
  { key: "category", label: "Category", synonyms: ["category", "categories", "type", "group", "section", "subsystem", "module"] },
  { key: "supplier", label: "Supplier", synonyms: ["supplier", "store", "shop", "vendor", "seller", "source", "where to buy", "bought from", "purchased from"] },
  { key: "link", label: "Link", synonyms: ["link", "links", "url", "product link", "shop link", "website"] },
  { key: "quantity", label: "Quantity", synonyms: ["quantity", "qty", "pcs", "pieces", "count", "no of pcs", "quantity bought", "qty bought", "units"] },
  { key: "quantityNeeded", label: "Qty needed", synonyms: ["qty needed", "quantity needed", "needed", "required", "qty required", "quantity required"] },
  { key: "unitPrice", label: "Unit price", synonyms: ["unit price", "price", "unit cost", "price each", "cost each", "price per unit", "cost per unit", "srp", "price php", "unit price php"] },
  { key: "shippingFee", label: "Shipping fee", synonyms: ["shipping", "shipping fee", "sf", "delivery fee", "shipping cost", "delivery"] },
  { key: "total", label: "Total cost", synonyms: ["total cost", "total", "total price", "amount", "subtotal", "total php", "total amount"] },
  { key: "status", label: "Order status", synonyms: ["order status", "status", "delivery status", "purchase status", "order"] },
  { key: "tested", label: "Tested", synonyms: ["tested", "test", "test status", "test result", "testing", "working", "functional"] },
  { key: "testNotes", label: "Test notes", synonyms: ["test notes", "testing notes", "test remarks"] },
  { key: "notes", label: "Notes", synonyms: ["notes", "note", "remarks", "remark", "comments", "comment", "purpose", "function", "use", "usage"] },
  { key: "paidBy", label: "Paid by", synonyms: ["paid by", "bought by", "buyer", "purchased by", "payer"] },
  { key: "assignedTo", label: "In charge", synonyms: ["in charge", "assigned to", "assigned", "responsible", "person in charge", "pic", "owner"] },
] as const;

export type FieldKey = (typeof IMPORT_FIELDS)[number]["key"];
export type Mapping = Record<FieldKey, number>; // column index, -1 = not imported

/** What the server receives for each row. Money in centavos. */
export type ImportRow = {
  name: string;
  category: string;
  supplier: string;
  link: string;
  quantity: number;
  quantityNeeded: number | null;
  unitPrice: number;
  shippingFee: number;
  status: string;
  testStatus: string;
  testNotes: string;
  notes: string;
  paidBy: number | null;
  assignedTo: number | null;
};

export type PreviewRow = { sourceRow: number; item: ImportRow; warnings: string[] };

const norm = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NORMALIZED_SYNONYMS = IMPORT_FIELDS.map((f) => ({ key: f.key, set: new Set(f.synonyms.map(norm)) }));

// ── CSV ──────────────────────────────────────────────────────────────────

/** RFC 4180-ish CSV parser: quoted fields, escaped quotes, newlines inside quotes, , or ; or tab. */
export function parseCSV(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// ── Header detection & mapping ───────────────────────────────────────────

function fieldForHeader(header: Cell): FieldKey | null {
  const h = norm(header);
  if (!h) return null;
  return NORMALIZED_SYNONYMS.find((f) => f.set.has(h))?.key ?? null;
}

/** Index of the row that looks most like a header (title rows and summary boxes above it are skipped). */
export function findHeaderRow(rows: Cell[][]): number {
  let best = -1;
  let bestScore = 1; // need at least 2 recognised columns
  rows.slice(0, 40).forEach((row, i) => {
    const fields = new Set(row.map(fieldForHeader).filter(Boolean));
    const score = fields.size + (fields.has("name") ? 1 : 0);
    if (fields.has("name") && score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best === -1 ? 0 : best;
}

export function autoMap(header: Cell[]): Mapping {
  const used = new Set<number>();
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, -1])) as Mapping;
  for (const field of IMPORT_FIELDS) {
    const synonyms = NORMALIZED_SYNONYMS.find((s) => s.key === field.key)!.set;
    // Prefer the synonym order (e.g. "item name" beats "description"), then column order.
    for (const syn of field.synonyms.map(norm)) {
      const idx = header.findIndex((h, i) => !used.has(i) && norm(h) === syn && synonyms.has(syn));
      if (idx !== -1) {
        mapping[field.key] = idx;
        used.add(idx);
        break;
      }
    }
  }
  return mapping;
}

// ── Cell values ──────────────────────────────────────────────────────────

function text(cell: Cell): string {
  if (cell == null) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).trim();
}

/** "₱1,996.33", "P 299", "PHP 45", 299 → centavos. null if not a number. */
export function moneyCell(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) && cell >= 0 ? Math.round(cell * 100) : null;
  const s = text(cell).replace(/^(php|₱|p)\s*/i, "").replace(/[₱,\s]/g, "");
  if (!s || s === "-") return null;
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

function intCell(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) && cell >= 0 ? Math.round(cell) : null;
  const m = /^\d[\d,]*/.exec(text(cell));
  return m ? Number(m[0].replace(/,/g, "")) : null;
}

export function normalizeStatus(cell: Cell): { value: string; known: boolean } {
  const s = norm(cell);
  if (!s) return { value: "to_order", known: true };
  if (/(bought|purchased) (in|at|from)? ?(the )?(store|shop|physical)|in store|walk in|bought$/.test(s)) return { value: "bought_in_store", known: true };
  if (/deliver|received|arrived|complete|done|on hand/.test(s)) return { value: "delivered", known: true };
  if (/transit|ship|to receive|out for|on the way|otw/.test(s)) return { value: "in_transit", known: true };
  if (/^ordered|order placed|placed|paid|checked out|processing/.test(s)) return { value: "ordered", known: true };
  if (/to (order|buy)|not yet|pending|none|planned|need/.test(s)) return { value: "to_order", known: true };
  return { value: "to_order", known: false };
}

export function normalizeTested(cell: Cell): string {
  if (cell === true) return "passed";
  if (cell === false) return "untested";
  const s = norm(cell);
  if (!s) return "untested";
  if (/^(true|yes|y|1|ok|okay|passed|pass|working|works|good|functional|tested|done)$/.test(s) || /^[✓✔☑]$/.test(String(cell).trim())) return "passed";
  if (/fail|faulty|defect|broken|not working|damaged|dead|bad/.test(s)) return "failed";
  if (/^(n a|na|not applicable|no test needed)$/.test(s)) return "na";
  return "untested";
}

function matchMember(cell: Cell, members: { id: number; name: string }[]): number | null {
  const s = norm(cell);
  if (!s) return null;
  const exact = members.find((m) => norm(m.name) === s);
  if (exact) return exact.id;
  const first = members.filter((m) => norm(m.name).split(" ")[0] === s.split(" ")[0]);
  return first.length === 1 ? first[0].id : null;
}

// ── Rows → components ────────────────────────────────────────────────────

const TOTAL_ROW = /^(total|totals|grand total|sub ?total|overall total)$/;

export function buildPreview(
  rows: Cell[][],
  headerRow: number,
  mapping: Mapping,
  members: { id: number; name: string }[],
): PreviewRow[] {
  const get = (row: Cell[], key: FieldKey): Cell => (mapping[key] >= 0 ? row[mapping[key]] : null);
  const out: PreviewRow[] = [];

  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const name = text(get(row, "name"));
    if (TOTAL_ROW.test(norm(name))) break; // end of the table
    if (!name) continue;

    const warnings: string[] = [];
    let quantity = intCell(get(row, "quantity"));
    if (quantity == null) {
      quantity = 1;
      if (mapping.quantity >= 0) warnings.push("No quantity — set to 1");
    }
    const quantityNeeded = intCell(get(row, "quantityNeeded"));
    let unitPrice = moneyCell(get(row, "unitPrice"));
    let shippingFee = moneyCell(get(row, "shippingFee")) ?? 0;
    const total = moneyCell(get(row, "total"));

    if (total != null && total > 0 && quantity > 0) {
      const computed = (unitPrice ?? 0) * quantity + shippingFee;
      if (unitPrice == null || unitPrice === 0 || Math.abs(computed - total) > quantity) {
        const goods = Math.max(0, total - shippingFee);
        const per = Math.floor(goods / quantity);
        if (unitPrice) {
          warnings.push(`Total ₱${(total / 100).toFixed(2)} ≠ ${quantity} × ₱${(unitPrice / 100).toFixed(2)} — kept the total (₱${(per / 100).toFixed(2)} each). Please check.`);
        }
        unitPrice = per;
        shippingFee += goods - per * quantity; // leftover centavos so the total stays exact
      }
    }
    if (unitPrice == null) unitPrice = 0;

    const statusCell = get(row, "status");
    const status = normalizeStatus(statusCell);
    if (!status.known) warnings.push(`Unknown status “${text(statusCell)}” — set to To order`);

    const paidByCell = get(row, "paidBy");
    const paidBy = matchMember(paidByCell, members);
    if (text(paidByCell) && paidBy == null && !/common|fund|group|pool|all/i.test(text(paidByCell))) {
      warnings.push(`“${text(paidByCell)}” isn't a project member — paid by the common fund`);
    }
    const assignedCell = get(row, "assignedTo");
    const assignedTo = matchMember(assignedCell, members);
    if (text(assignedCell) && assignedTo == null) warnings.push(`“${text(assignedCell)}” isn't a project member — no one in charge`);

    let link = text(get(row, "link"));
    if (link && !/^https?:\/\//i.test(link)) link = /\./.test(link) ? `https://${link}` : "";

    out.push({
      sourceRow: r + 1,
      warnings,
      item: {
        name: name.slice(0, 200),
        category: text(get(row, "category")).slice(0, 80),
        supplier: text(get(row, "supplier")).slice(0, 120),
        link: link.slice(0, 1000),
        quantity: Math.min(quantity, 100000),
        quantityNeeded: quantityNeeded == null ? null : Math.min(quantityNeeded, 100000),
        unitPrice,
        shippingFee,
        status: status.value,
        testStatus: normalizeTested(get(row, "tested")),
        testNotes: text(get(row, "testNotes")).slice(0, 2000),
        notes: text(get(row, "notes")).slice(0, 2000),
        paidBy,
        assignedTo,
      },
    });
  }
  return out;
}

/** A starter file teams can fill in. */
export const TEMPLATE_CSV = [
  "Item Name,Category,Supplier,Link,Quantity,Qty Needed,Unit Price,Shipping Fee,Order Status,Tested,Test Notes,Notes,Paid By,In Charge",
  'ESP32 DevKit,Core electronics,Shopee,https://shopee.ph/,3,4,299.00,45.00,Delivered,TRUE,Flashed blink sketch OK,Main controller,,',
  "Push button (waterproof),Inputs and outputs,,,3,3,,,To order,FALSE,,Manual SOS,,",
].join("\r\n");
