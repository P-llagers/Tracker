"use server";

import { revalidatePath } from "next/cache";
import { canEdit, isAdmin, requireMember, VIEWER_ERROR } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { formatDate, formatPeso, parsePeso } from "@/lib/format";
import { notifyMemberNow, notifyTeam } from "@/lib/notify";
import { getMembers, getOverview } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";
import { toContribution } from "@/lib/types";

export type MoneyState = { error?: string; message?: string; ok?: number };

export async function addContribution(_prev: MoneyState, fd: FormData): Promise<MoneyState> {
  const me = await requireMember();
  if (!canEdit(me)) return { error: VIEWER_ERROR };

  const members = await getMembers();
  const member = members.find((m) => m.id === Number(fd.get("memberId")));
  if (!member) return { error: "Choose who the money is from." };

  const amount = parsePeso(fd.get("amount"));
  if (!amount) return { error: "Enter an amount greater than zero, like 500 or 1,996.33." };

  const kind = fd.get("kind") === "refund" ? "refund" : "contribution";
  const date = String(fd.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 300);

  must(
    await db().from("contributions").insert({ member_id: member.id, amount, kind, date, note, recorded_by: me.id }),
    "recording the contribution",
  );

  const verb = kind === "refund" ? `recorded a ${formatPeso(amount)} refund to ${member.name}` : `recorded ${formatPeso(amount)} from ${member.name}`;
  await logActivity({ actorId: me.id, kind: `money.${kind}`, message: `${verb}${note ? ` — “${note}”` : ""}` });

  notifyTeam("finance", me, {
    subject: kind === "refund" ? `Refund to ${member.name}: ${formatPeso(amount)}` : `${member.name} contributed ${formatPeso(amount)}`,
    heading: kind === "refund" ? `${formatPeso(amount)} refunded to ${member.name}` : `${member.name} put in ${formatPeso(amount)}`,
    rows: [
      ["Date", formatDate(date)],
      ["Recorded by", me.name],
      ...(note ? [["Note", note] as [string, string]] : []),
    ],
    cta: { label: "See balances", path: "/money" },
  });

  revalidatePath("/", "layout");
  return { message: "Saved.", ok: Date.now() };
}

export async function deleteContribution(fd: FormData) {
  const me = await requireMember();
  const id = Number(fd.get("id"));
  const row = must(await db().from("contributions").select("*").eq("id", id).maybeSingle(), "loading contribution");
  if (!row) return;
  const c = toContribution(row);
  if (!isAdmin(me) && c.recordedBy !== me.id) throw new Error("Only admins or the person who recorded it can delete this.");

  must(await db().from("contributions").delete().eq("id", id), "deleting the contribution");
  const members = await getMembers();
  const who = members.find((m) => m.id === c.memberId)?.name ?? "someone";
  await logActivity({
    actorId: me.id,
    kind: "money.deleted",
    message: `deleted a ${formatPeso(c.amount)} ${c.kind} entry for ${who} (${formatDate(c.date)})`,
  });
  revalidatePath("/", "layout");
}

/** Emails a member how much they still owe toward their share. */
export async function sendReminder(_prev: MoneyState, fd: FormData): Promise<MoneyState> {
  const me = await requireMember();
  if (!canEdit(me)) return { error: VIEWER_ERROR };

  const { finance } = await getOverview();
  const entry = finance.balances.find((b) => b.member.id === Number(fd.get("memberId")));
  if (!entry) return { error: "Member not found." };
  if (entry.balance >= 0) return { message: `${entry.member.name} doesn't owe anything right now.` };
  if (!entry.member.active) return { error: `${entry.member.name}'s account is deactivated.` };

  const owed = -entry.balance;
  const res = await notifyMemberNow(entry.member, {
    subject: `Friendly reminder: ${formatPeso(owed)} for thesis expenses`,
    heading: `You have ${formatPeso(owed)} left to contribute`,
    body: [`${me.name} sent you a reminder about your share of the thesis expenses.`],
    rows: [
      ["Total spent so far", formatPeso(finance.spent)],
      ["Your share", formatPeso(entry.share)],
      ["You've put in", formatPeso(entry.contributed)],
      ["Remaining", formatPeso(owed)],
    ],
    cta: { label: "See the breakdown", path: "/money" },
  });
  if (!res.ok) return { error: `Email failed: ${res.error}` };

  await logActivity({ actorId: me.id, kind: "money.reminder", message: `sent a payment reminder to ${entry.member.name} (${formatPeso(owed)})` });
  revalidatePath("/money");
  return { message: `Reminder sent to ${entry.member.name}.` };
}
