/* Domain types (camelCase) + mappers from Postgres rows (snake_case). Money is in centavos. */

export type Role = "admin" | "member" | "viewer";

/** A person (one per email). */
export type Profile = {
  id: number;
  email: string;
  name: string;
  createdAt: string;
  lastSeenAt: string | null;
};

export type Project = {
  id: number;
  name: string;
  title: string;
  teamName: string;
  budget: number;
  createdBy: number | null;
  createdAt: string;
};

/**
 * A person as a member of one project. `id` is the PROFILE id (what items, contributions
 * and activity reference); `membershipId` is the project_members row.
 */
export type Member = {
  id: number;
  membershipId: number;
  projectId: number;
  name: string;
  email: string;
  role: Role;
  splitsCost: boolean;
  active: boolean;
  notifyProcurement: boolean;
  notifyTesting: boolean;
  notifyFinance: boolean;
  notifyTeam: boolean;
  notifyOwn: boolean;
  joinedAt: string;
  lastSeenAt: string | null;
};

export type Invite = {
  id: number;
  projectId: number;
  email: string;
  name: string;
  role: Role;
  splitsCost: boolean;
  status: "pending" | "accepted" | "declined" | "cancelled";
  invitedBy: number | null;
  expiresAt: string;
  createdAt: string;
};

export type Item = {
  id: number;
  projectId: number;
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
  projectId: number;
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
  projectId: number;
  actorId: number | null;
  itemId: number | null;
  kind: string;
  message: string;
  createdAt: string;
};

export type Attachment = {
  id: number;
  projectId: number;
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
const num = (v: unknown) => (v == null ? null : Number(v));

export const toProfile = (r: Row): Profile => ({
  id: Number(r.id),
  email: r.email,
  name: r.name ?? "",
  createdAt: r.created_at,
  lastSeenAt: r.last_seen_at ?? null,
});

export const toProject = (r: Row): Project => ({
  id: Number(r.id),
  name: r.name,
  title: r.title ?? "",
  teamName: r.team_name ?? "",
  budget: r.budget ?? 0,
  createdBy: num(r.created_by),
  createdAt: r.created_at,
});

/** Expects a project_members row with the person embedded as `profiles`. */
export const toMember = (r: Row): Member => {
  const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  return {
    id: Number(r.profile_id),
    membershipId: Number(r.id),
    projectId: Number(r.project_id),
    name: p?.name || p?.email?.split("@")[0] || "Unknown",
    email: p?.email ?? "",
    role: r.role,
    splitsCost: r.splits_cost,
    active: r.active,
    notifyProcurement: r.notify_procurement,
    notifyTesting: r.notify_testing,
    notifyFinance: r.notify_finance,
    notifyTeam: r.notify_team,
    notifyOwn: r.notify_own,
    joinedAt: r.joined_at,
    lastSeenAt: p?.last_seen_at ?? null,
  };
};

export const toInvite = (r: Row): Invite => ({
  id: Number(r.id),
  projectId: Number(r.project_id),
  email: r.email,
  name: r.name ?? "",
  role: r.role,
  splitsCost: r.splits_cost,
  status: r.status,
  invitedBy: num(r.invited_by),
  expiresAt: r.expires_at,
  createdAt: r.created_at,
});

export const toItem = (r: Row): Item => ({
  id: Number(r.id),
  projectId: Number(r.project_id),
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
  paidBy: num(r.paid_by),
  assignedTo: num(r.assigned_to),
  testedBy: num(r.tested_by),
  createdBy: num(r.created_by),
  orderedAt: r.ordered_at,
  receivedAt: r.received_at,
  testedAt: r.tested_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toContribution = (r: Row): Contribution => ({
  id: Number(r.id),
  projectId: Number(r.project_id),
  memberId: Number(r.member_id),
  amount: r.amount,
  kind: r.kind,
  note: r.note,
  date: r.date,
  recordedBy: num(r.recorded_by),
  createdAt: r.created_at,
});

export const toActivity = (r: Row): Activity => ({
  id: Number(r.id),
  projectId: Number(r.project_id),
  actorId: num(r.actor_id),
  itemId: num(r.item_id),
  kind: r.kind,
  message: r.message,
  createdAt: r.created_at,
});

export const toAttachment = (r: Row): Attachment => ({
  id: Number(r.id),
  projectId: Number(r.project_id),
  itemId: Number(r.item_id),
  path: r.path,
  fileName: r.file_name,
  contentType: r.content_type,
  size: r.size,
  uploadedBy: num(r.uploaded_by),
  createdAt: r.created_at,
});

/** Item fields as database columns, for inserts/updates. */
export function itemToRow(i: Partial<Item>): Row {
  const map: Record<string, string> = {
    projectId: "project_id",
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
