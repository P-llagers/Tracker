export type Tone = "ok" | "warn" | "bad" | "info" | "teal" | "neutral";

export const ORDER_STATUSES = [
  { value: "to_order", label: "To order", tone: "bad" },
  { value: "ordered", label: "Ordered", tone: "warn" },
  { value: "in_transit", label: "In transit", tone: "info" },
  { value: "delivered", label: "Delivered", tone: "ok" },
  { value: "bought_in_store", label: "Bought in store", tone: "teal" },
] as const satisfies readonly { value: string; label: string; tone: Tone }[];

export type OrderStatus = (typeof ORDER_STATUSES)[number]["value"];

/** Statuses where we physically have the part. */
export const RECEIVED_STATUSES: readonly string[] = ["delivered", "bought_in_store"];
/** Statuses that are still on the way. */
export const PENDING_STATUSES: readonly string[] = ["ordered", "in_transit"];

export const TEST_STATUSES = [
  { value: "untested", label: "Untested", tone: "neutral" },
  { value: "passed", label: "Working", tone: "ok" },
  { value: "failed", label: "Faulty", tone: "bad" },
  { value: "na", label: "No test needed", tone: "neutral" },
] as const satisfies readonly { value: string; label: string; tone: Tone }[];

export type TestStatus = (typeof TEST_STATUSES)[number]["value"];

export const ROLES = [
  { value: "admin", label: "Admin", hint: "Full access, manages members and settings" },
  { value: "member", label: "Member", hint: "Can add and edit components and money" },
  { value: "viewer", label: "Viewer", hint: "Read-only, e.g. your adviser" },
] as const;

export type Role = (typeof ROLES)[number]["value"];

export const DEFAULT_CATEGORIES = [
  "Core electronics",
  "Power",
  "Radio",
  "Inputs and outputs",
  "Passive components",
  "Enclosure and wearable",
  "Tools and consumables",
];

export function orderStatus(value: string) {
  return ORDER_STATUSES.find((s) => s.value === value) ?? ORDER_STATUSES[0];
}

export function testStatus(value: string) {
  return TEST_STATUSES.find((s) => s.value === value) ?? TEST_STATUSES[0];
}

export function roleLabel(value: string) {
  return ROLES.find((r) => r.value === value)?.label ?? value;
}

export function isOrderStatus(v: unknown): v is OrderStatus {
  return ORDER_STATUSES.some((s) => s.value === v);
}

export function isTestStatus(v: unknown): v is TestStatus {
  return TEST_STATUSES.some((s) => s.value === v);
}

export function isRole(v: unknown): v is Role {
  return ROLES.some((r) => r.value === v);
}
