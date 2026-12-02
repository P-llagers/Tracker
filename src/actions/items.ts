"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accessFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isOrderStatus, isTestStatus, orderStatus, RECEIVED_STATUSES, testStatus } from "@/lib/constants";
import { itemCost } from "@/lib/finance";
import { formatPeso, parsePeso } from "@/lib/format";
import { notifyPerson, notifyTeam } from "@/lib/notify";
import { itemPath, projectPath } from "@/lib/paths";
import { getItem, getMembers } from "@/lib/queries";
import { ATTACHMENTS_BUCKET } from "@/lib/supabase/env";
import { db, must } from "@/lib/supabase/server";
import { itemToRow, toItem, type Item, type Member, type Project } from "@/lib/types";

export type FormState = { error?: string; message?: string };

type Editable = Pick<
  Item,
  | "name"
  | "category"
  | "supplier"
  | "link"
  | "quantity"
  | "quantityNeeded"
  | "unitPrice"
  | "shippingFee"
  | "status"
  | "testStatus"
  | "testNotes"
  | "notes"
  | "paidBy"
  | "assignedTo"
>;

function str(fd: FormData, key: string, max: number): string {
  return String(fd.get(key) ?? "")
    .trim()
    .slice(0, max);
}

function parseItemForm(fd: FormData, memberIds: Set<number>): { data: Editable } | { error: string } {
  const name = str(fd, "name", 200);
  if (!name) return { error: "Give the component a name." };

  let link = str(fd, "link", 1000);
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  if (link) {
    try {
      new URL(link);
    } catch {
      return { error: "The link doesn't look like a web address." };
    }
  }

  const quantity = Number(str(fd, "quantity", 10) || "0");
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100000) return { error: "Quantity must be a whole number." };

  const neededRaw = str(fd, "quantityNeeded", 10);
  const quantityNeeded = neededRaw === "" ? null : Number(neededRaw);
  if (quantityNeeded !== null && (!Number.isInteger(quantityNeeded) || quantityNeeded < 0 || quantityNeeded > 100000)) {
    return { error: "Quantity needed must be a whole number." };
  }

  const unitPrice = parsePeso(fd.get("unitPrice"));
  if (unitPrice === null) return { error: "Unit price should be a number like 299 or 116.50." };
  const shippingFee = parsePeso(fd.get("shippingFee"));
  if (shippingFee === null) return { error: "Shipping fee should be a number like 45 or 0." };

  const status = String(fd.get("status") ?? "to_order");
  if (!isOrderStatus(status)) return { error: "Pick an order status." };
  const testStatusValue = String(fd.get("testStatus") ?? "untested");
  if (!isTestStatus(testStatusValue)) return { error: "Pick a test result." };

  const memberRef = (key: string): number | null | "bad" => {
    const raw = String(fd.get(key) ?? "");
    if (!raw) return null;
    const id = Number(raw);
    return memberIds.has(id) ? id : "bad";
  };
  const paidBy = memberRef("paidBy");
  const assignedTo = memberRef("assignedTo");
  if (paidBy === "bad" || assignedTo === "bad") return { error: "That member isn't in this project anymore — reload the page." };

  return {
    data: {
      name,
      category: str(fd, "category", 80),
      supplier: str(fd, "supplier", 120),
      link,
      quantity,
      quantityNeeded,
      unitPrice,
      shippingFee,
      status,
      testStatus: testStatusValue,
      testNotes: str(fd, "testNotes", 2000),
      notes: str(fd, "notes", 2000),
      paidBy,
      assignedTo,
    },
  };
}

// ── Create / update ─────────────────────────────────────────────────────────

export async function saveItem(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) return a;
  const { project, me } = a;

  const members = await getMembers(project.id);
  const parsed = parseItemForm(fd, new Set(members.map((m) => m.id)));
  if ("error" in parsed) return parsed;
  const data = parsed.data;
  const id = Number(fd.get("id")) || null;

  if (id) {
    const old = await getItem(project.id, id);
    if (!old) return { error: "This component was deleted by someone else." };
    await applyItemChange(project, me, old, data, members);
    revalidatePath("/", "layout");
    redirect(`${itemPath(project.id, id)}?saved=1`);
  }

  const now = new Date().toISOString();
  const tested = data.testStatus === "passed" || data.testStatus === "failed";
  const created = toItem(
    must(
      await db()
        .from("items")
        .insert(
          itemToRow({
            ...data,
            projectId: project.id,
            createdBy: me.id,
            orderedAt: data.status !== "to_order" ? now : null,
            receivedAt: RECEIVED_STATUSES.includes(data.status) ? now : null,
            testedAt: tested ? now : null,
            testedBy: tested ? me.id : null,
          }),
        )
        .select("*")
        .single(),
      "adding the component",
    ),
  );

  await logActivity({ projectId: project.id, actorId: me.id, itemId: created.id, kind: "item.created", message: `added ${created.name}` });

  const assignee = members.find((m) => m.id === created.assignedTo);
  notifyTeam(project, "procurement", me, {
    subject: `New component: ${created.name}`,
    heading: `${me.name} added ${created.name}`,
    rows: [
      ["Category", created.category || "—"],
      ["Quantity", String(created.quantity)],
      ["Est. cost", formatPeso(itemCost(created))],
      ["Status", orderStatus(created.status).label],
      ["In charge", assignee?.name ?? "Nobody yet"],
    ],
    cta: { label: "View component", path: itemPath(project.id, created.id) },
  });
  if (assignee && assignee.id !== me.id) notifyAssignee(project, assignee, me, created);

  revalidatePath("/", "layout");
  redirect(`${itemPath(project.id, created.id)}?saved=1`);
}

/** Inline status / test-result change from the list. */
export async function quickUpdateItem(
  projectId: number,
  id: number,
  field: "status" | "testStatus",
  value: string,
): Promise<{ error?: string }> {
  const a = await accessFor(projectId, "edit");
  if ("error" in a) return a;
  if (field === "status" && !isOrderStatus(value)) return { error: "Unknown status." };
  if (field === "testStatus" && !isTestStatus(value)) return { error: "Unknown test result." };

  const old = await getItem(a.project.id, id);
  if (!old) return { error: "This component was deleted by someone else." };
  await applyItemChange(a.project, a.me, old, { [field]: value }, await getMembers(a.project.id));
  revalidatePath("/", "layout");
  return {};
}

export async function deleteItem(fd: FormData) {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) throw new Error(a.error);
  const { project, me } = a;
  const id = Number(fd.get("id"));
  const item = await getItem(project.id, id);
  if (!item) redirect(projectPath(project.id, "/items"));

  const files = must(
    await db().from("attachments").select("path").eq("project_id", project.id).eq("item_id", id),
    "loading attachments",
  ) as { path: string }[];
  if (files.length) await db().storage.from(ATTACHMENTS_BUCKET).remove(files.map((f) => f.path));
  must(await db().from("items").delete().eq("project_id", project.id).eq("id", id), "deleting the component");

  await logActivity({ projectId: project.id, actorId: me.id, itemId: id, kind: "item.deleted", message: `deleted ${item.name}` });
  revalidatePath("/", "layout");
  redirect(projectPath(project.id, "/items"));
}

// ── Shared change logic ─────────────────────────────────────────────────────

async function applyItemChange(project: Project, me: Member, old: Item, patch: Partial<Editable>, members: Member[]) {
  const next: Item = { ...old, ...patch };
  const now = new Date().toISOString();
  const extra: Partial<Item> = { updatedAt: now };

  if (next.status !== old.status) {
    if (next.status === "to_order") {
      extra.orderedAt = null;
      extra.receivedAt = null;
    } else {
      if (!old.orderedAt) extra.orderedAt = now;
      if (RECEIVED_STATUSES.includes(next.status) && !RECEIVED_STATUSES.includes(old.status)) extra.receivedAt = now;
      if (!RECEIVED_STATUSES.includes(next.status)) extra.receivedAt = null;
    }
  }
  if (next.testStatus !== old.testStatus) {
    const tested = next.testStatus === "passed" || next.testStatus === "failed";
    extra.testedAt = tested ? now : null;
    extra.testedBy = tested ? me.id : null;
  }

  const names = new Map(members.map((m) => [m.id, m.name]));
  const changes = describeChanges(old, next, names);
  if (!changes.length) return;

  must(
    await db().from("items").update(itemToRow({ ...patch, ...extra })).eq("project_id", project.id).eq("id", old.id),
    "saving the component",
  );

  // Activity log
  const fields = new Set(changes.map((c) => c.field));
  const onlyStatus = fields.size === 1 && fields.has("status");
  const onlyTest = [...fields].every((f) => f === "testStatus" || f === "testNotes") && fields.has("testStatus");
  let message: string;
  let kind = "item.updated";
  if (onlyStatus) {
    kind = "item.status";
    message = `marked ${next.name} as ${orderStatus(next.status).label}`;
  } else if (onlyTest) {
    kind = "item.test";
    message = `marked ${next.name} as ${testStatus(next.testStatus).label}${next.testNotes && fields.has("testNotes") ? ` — “${next.testNotes}”` : ""}`;
  } else {
    message = `updated ${old.name}: ${changes.map((c) => c.text).join("; ")}`;
  }
  await logActivity({ projectId: project.id, actorId: me.id, itemId: old.id, kind, message });

  // Emails
  if (fields.has("status")) {
    const label = orderStatus(next.status).label;
    notifyTeam(project, "procurement", me, {
      subject: `${next.name}: ${label}`,
      heading: `${next.name} is now ${label}`,
      body: [`${me.name} updated the order status.`],
      rows: [
        ["Was", orderStatus(old.status).label],
        ["Now", label],
        ["Quantity", String(next.quantity)],
        ["Cost", formatPeso(itemCost(next))],
      ],
      cta: { label: "View component", path: itemPath(project.id, old.id) },
    });
  }
  if (fields.has("testStatus") && (next.testStatus === "passed" || next.testStatus === "failed")) {
    const ok = next.testStatus === "passed";
    notifyTeam(project, "testing", me, {
      subject: ok ? `${next.name} passed testing` : `${next.name} FAILED testing`,
      heading: ok ? `${next.name} is working` : `${next.name} is faulty`,
      body: [ok ? `${me.name} tested it and it works.` : `${me.name} tested it and found a problem.`],
      rows: [
        ["Result", testStatus(next.testStatus).label],
        ["Tested by", me.name],
        ...(next.testNotes ? [["Notes", next.testNotes] as [string, string]] : []),
      ],
      cta: { label: "View component", path: itemPath(project.id, old.id) },
    });
  }
  if (fields.has("assignedTo") && next.assignedTo && next.assignedTo !== me.id) {
    const assignee = members.find((m) => m.id === next.assignedTo);
    if (assignee) notifyAssignee(project, assignee, me, next);
  }
}

function notifyAssignee(project: Project, assignee: Member, me: Member, item: Item) {
  notifyPerson(assignee, project, {
    subject: `You're in charge of ${item.name}`,
    heading: `${me.name} put you in charge of ${item.name}`,
    body: [
      item.status === "to_order"
        ? "It still needs to be ordered. Update its status in the tracker once it's bought."
        : `Current status: ${orderStatus(item.status).label}.`,
    ],
    rows: [
      ["Quantity", String(item.quantity)],
      ["Supplier", item.supplier || "—"],
      ["Notes", item.notes || "—"],
    ],
    cta: { label: "Open component", path: itemPath(project.id, item.id) },
  });
}

type Change = { field: keyof Editable; text: string };

function describeChanges(old: Item, next: Item, names: Map<number, string>): Change[] {
  const who = (id: number | null, none: string) => (id == null ? none : (names.get(id) ?? "someone"));
  const out: Change[] = [];
  const diff = (field: keyof Editable, label: string, fmt: (v: Item) => string) => {
    if (old[field] !== next[field]) out.push({ field, text: `${label} ${fmt(old)} → ${fmt(next)}` });
  };
  const edited = (field: keyof Editable, label: string) => {
    if (old[field] !== next[field]) out.push({ field, text: `edited ${label}` });
  };

  diff("name", "name", (v) => `“${v.name}”`);
  diff("status", "status", (v) => orderStatus(v.status).label);
  diff("testStatus", "test", (v) => testStatus(v.testStatus).label);
  diff("quantity", "qty", (v) => String(v.quantity));
  diff("quantityNeeded", "qty needed", (v) => (v.quantityNeeded == null ? "—" : String(v.quantityNeeded)));
  diff("unitPrice", "unit price", (v) => formatPeso(v.unitPrice));
  diff("shippingFee", "shipping", (v) => formatPeso(v.shippingFee));
  diff("category", "category", (v) => v.category || "—");
  diff("supplier", "supplier", (v) => v.supplier || "—");
  diff("paidBy", "paid by", (v) => who(v.paidBy, "common fund"));
  diff("assignedTo", "in charge", (v) => who(v.assignedTo, "nobody"));
  edited("link", "link");
  edited("notes", "notes");
  edited("testNotes", "test notes");
  return out;
}
