"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accessFor, requireUser, safeNext } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/email";
import { notifyPersonNow } from "@/lib/notify";
import { db, must } from "@/lib/supabase/server";

export type AccountState = { error?: string; message?: string; ok?: number };

function readName(fd: FormData) {
  return String(fd.get("name") ?? "").trim().slice(0, 80);
}

/** First sign-in: ask for a display name, then continue where they were going. */
export async function saveWelcome(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const user = await requireUser();
  const name = readName(fd);
  if (!name) return { error: "Enter your name so teammates know who you are." };
  must(await db().from("profiles").update({ name }).eq("id", user.id), "saving your name");
  revalidatePath("/", "layout");
  redirect(safeNext(fd.get("next")));
}

export async function updateAccount(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const user = await requireUser();
  const name = readName(fd);
  if (!name) return { error: "Your name can't be empty." };
  must(await db().from("profiles").update({ name }).eq("id", user.id), "saving your name");
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

/** Which emails I get from one project. */
export async function updateMyNotifications(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const a = await accessFor(fd.get("projectId"), "view");
  if ("error" in a) return a;
  const on = (k: string) => fd.get(k) === "on";
  must(
    await db()
      .from("project_members")
      .update({
        notify_procurement: on("notifyProcurement"),
        notify_testing: on("notifyTesting"),
        notify_finance: on("notifyFinance"),
        notify_team: on("notifyTeam"),
        notify_own: on("notifyOwn"),
      })
      .eq("id", a.me.membershipId),
    "saving your email settings",
  );
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

export async function sendTestEmail(_prev: AccountState): Promise<AccountState> {
  const user = await requireUser();
  const res = await notifyPersonNow(user, null, {
    subject: "Test email from Thesis Tracker",
    heading: "Email notifications are working",
    body: ["If you can read this, the tracker can reach your inbox. You can delete this email."],
    cta: { label: "Open the tracker", path: "/" },
    footer: "You asked for this test email from your account page.",
  });
  if (!res.ok) return { error: `Sending failed: ${res.error}` };
  return {
    message: isEmailConfigured()
      ? `Sent to ${user.email}. Check your inbox (and the spam folder).`
      : "SMTP isn't configured, so the email was printed in the server terminal instead.",
  };
}
