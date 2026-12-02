/* Domain types (camelCase) + mappers from Postgres rows (snake_case). Money is in centavos. */

export type Member = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "member" | "viewer";
  splitsCost: boolean;
  active: boolean;
  notifyProcurement: boolean;
  notifyTesting: boolean;
  notifyFinance: boolean;
  notifyTeam: boolean;
  notifyOwn: boolean;
  createdAt: string;
  lastSeenAt: string | null;
};

export type Item = {
  id: number;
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
  testedBy: number | null;
  createdBy: number | null;
  orderedAt: string | null;
  receivedAt: string | null;
  testedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Contribution = {
  id: number;
  memberId: number;
  amount: number;
  kind: "contribution" | "refund";
  note: string;
  /** YYYY-MM-DD */
  date: string;
  recordedBy: number | null;
  createdAt: string;
};

export type Activity = {
  id: number;
  actorId: number | null;
  itemId: number | null;
  kind: string;
  message: string;
  createdAt: string;
};

export type Attachment = {
  id: number;
  itemId: number;
  path: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedBy: number | null;
  createdAt: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const toMember = (r: Row): Member => ({
  id: Number(r.id),
  name: r.name,
  email: r.email,
  role: r.role,
  splitsCost: r.splits_cost,
  active: r.active,
  notifyProcurement: r.notify_procurement,
  notifyTesting: r.notify_testing,
  notifyFinance: r.notify_finance,
  notifyTeam: r.notify_team,
  notifyOwn: r.notify_own,
  createdAt: r.created_at,
  lastSeenAt: r.last_seen_at,
});

export const toItem = (r: Row): Item => ({
  id: Number(r.id),
  name: r.name,
  category: r.category,
  supplier: r.supplier,
  link: r.link,
  quantity: r.quantity,
  quantityNeeded: r.quantity_needed,
  unitPrice: r.unit_price,
  shippingFee: r.shipping_fee,
  status: r.status,
  testStatus: r.test_status,
  testNotes: r.test_notes,
  notes: r.notes,
  paidBy: r.paid_by == null ? null : Number(r.paid_by),
  assignedTo: r.assigned_to == null ? null : Number(r.assigned_to),
  testedBy: r.tested_by == null ? null : Number(r.tested_by),
  createdBy: r.created_by == null ? null : Number(r.created_by),
  orderedAt: r.ordered_at,
  receivedAt: r.received_at,
  testedAt: r.tested_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toContribution = (r: Row): Contribution => ({
  id: Number(r.id),
  memberId: Number(r.member_id),
  amount: r.amount,
  kind: r.kind,
  note: r.note,
  date: r.date,
  recordedBy: r.recorded_by == null ? null : Number(r.recorded_by),
  createdAt: r.created_at,
});

export const toActivity = (r: Row): Activity => ({
  id: Number(r.id),
  actorId: r.actor_id == null ? null : Number(r.actor_id),
  itemId: r.item_id == null ? null : Number(r.item_id),
  kind: r.kind,
  message: r.message,
  createdAt: r.created_at,
});

export const toAttachment = (r: Row): Attachment => ({
  id: Number(r.id),
  itemId: Number(r.item_id),
  path: r.path,
  fileName: r.file_name,
  contentType: r.content_type,
  size: r.size,
  uploadedBy: r.uploaded_by == null ? null : Number(r.uploaded_by),
  createdAt: r.created_at,
});

/** Item fields as the database columns, for inserts/updates. */
export function itemToRow(i: Partial<Item>): Row {
  const map: Record<string, string> = {
    name: "name",
    category: "category",
    supplier: "supplier",
    link: "link",
    quantity: "quantity",
    quantityNeeded: "quantity_needed",
    unitPrice: "unit_price",
    shippingFee: "shipping_fee",
    status: "status",
    testStatus: "test_status",
    testNotes: "test_notes",
    notes: "notes",
    paidBy: "paid_by",
    assignedTo: "assigned_to",
    testedBy: "tested_by",
    createdBy: "created_by",
    orderedAt: "ordered_at",
    receivedAt: "received_at",
    testedAt: "tested_at",
    updatedAt: "updated_at",
  };
  const row: Row = {};
  for (const [k, v] of Object.entries(i)) if (k in map && v !== undefined) row[map[k]] = v;
  return row;
}
