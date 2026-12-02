"use server";

import { revalidatePath } from "next/cache";
import { accessFor, isAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { formatDate, formatPeso, parsePeso } from "@/lib/format";
import { notifyPersonNow, notifyTeam } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getMembers, getOverview } from "@/lib/queries";
import { db, must } from "@/lib/supabase/server";
import { toContribution } from "@/lib/types";

export type MoneyState = { error?: string; message?: string; ok?: number };

export async function addContribution(_prev: MoneyState, fd: FormData): Promise<MoneyState> {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) return a;
  const { project, me } = a;

  const members = await getMembers(project.id);
  const member = members.find((m) => m.id === Number(fd.get("memberId")));
  if (!member) return { error: "Choose who the money is from." };

  const amount = parsePeso(fd.get("amount"));
  if (!amount) return { error: "Enter an amount greater than zero, like 500 or 1,996.33." };

  const kind = fd.get("kind") === "refund" ? "refund" : "contribution";
  const date = String(fd.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 300);

  must(
    await db()
      .from("contributions")
      .insert({ project_id: project.id, member_id: member.id, amount, kind, date, note, recorded_by: me.id }),
    "recording the contribution",
  );

  const verb =
    kind === "refund" ? `recorded a ${formatPeso(amount)} refund to ${member.name}` : `recorded ${formatPeso(amount)} from ${member.name}`;
  await logActivity({ projectId: project.id, actorId: me.id, kind: `money.${kind}`, message: `${verb}${note ? ` — “${note}”` : ""}` });

  notifyTeam(project, "finance", me, {
    subject: kind === "refund" ? `Refund to ${member.name}: ${formatPeso(amount)}` : `${member.name} contributed ${formatPeso(amount)}`,
    heading: kind === "refund" ? `${formatPeso(amount)} refunded to ${member.name}` : `${member.name} put in ${formatPeso(amount)}`,
    rows: [
      ["Date", formatDate(date)],
      ["Recorded by", me.name],
      ...(note ? [["Note", note] as [string, string]] : []),
    ],
    cta: { label: "See balances", path: projectPath(project.id, "/money") },
  });

  revalidatePath("/", "layout");
  return { message: "Saved.", ok: Date.now() };
}

export async function deleteContribution(fd: FormData) {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) throw new Error(a.error);
  const row = must(
    await db().from("contributions").select("*").eq("project_id", a.project.id).eq("id", Number(fd.get("id"))).maybeSingle(),
    "loading contribution",
  );
  if (!row) return;
  const c = toContribution(row);
  if (!isAdmin(a.me) && c.recordedBy !== a.me.id) throw new Error("Only admins or the person who recorded it can delete this.");

  must(await db().from("contributions").delete().eq("id", c.id), "deleting the contribution");
  const who = (await getMembers(a.project.id)).find((m) => m.id === c.memberId)?.name ?? "someone";
  await logActivity({
    projectId: a.project.id,
    actorId: a.me.id,
    kind: "money.deleted",
    message: `deleted a ${formatPeso(c.amount)} ${c.kind} entry for ${who} (${formatDate(c.date)})`,
  });
  revalidatePath("/", "layout");
}

/** Emails a member how much they still owe toward their share. */
export async function sendReminder(_prev: MoneyState, fd: FormData): Promise<MoneyState> {
  const a = await accessFor(fd.get("projectId"), "edit");
  if ("error" in a) return a;

  const { finance } = await getOverview(a.project.id);
  const entry = finance.balances.find((b) => b.member.id === Number(fd.get("memberId")));
  if (!entry) return { error: "Member not found." };
  if (entry.balance >= 0) return { message: `${entry.member.name} doesn't owe anything right now.` };
  if (!entry.member.active) return { error: `${entry.member.name} is no longer in the project.` };

  const owed = -entry.balance;
  const res = await notifyPersonNow(entry.member, a.project, {
    subject: `Friendly reminder: ${formatPeso(owed)} for project expenses`,
    heading: `You have ${formatPeso(owed)} left to contribute`,
    body: [`${a.me.name} sent you a reminder about your share of ${a.project.name}'s expenses.`],
    rows: [
      ["Total spent so far", formatPeso(finance.spent)],
      ["Your share", formatPeso(entry.share)],
      ["You've put in", formatPeso(entry.contributed)],
      ["Remaining", formatPeso(owed)],
    ],
    cta: { label: "See the breakdown", path: projectPath(a.project.id, "/money") },
  });
  if (!res.ok) return { error: `Email failed: ${res.error}` };

  await logActivity({
    projectId: a.project.id,
    actorId: a.me.id,
    kind: "money.reminder",
    message: `sent a payment reminder to ${entry.member.name} (${formatPeso(owed)})`,
  });
  revalidatePath(projectPath(a.project.id, "/money"));
  return { message: `Reminder sent to ${entry.member.name}.` };
}
