"use server";

import { revalidatePath } from "next/cache";
import { ADMIN_ERROR, isAdmin, requireMember } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { formatPeso, parsePeso } from "@/lib/format";
import { isEmailConfigured } from "@/lib/email";
import { notifyMemberNow } from "@/lib/notify";
import { saveSettings } from "@/lib/settings";
import { db, must } from "@/lib/supabase/server";

export type SettingsState = { error?: string; message?: string; ok?: number };

export async function updateProfile(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await requireMember();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { error: "Your name can't be empty." };
  const on = (k: string) => fd.get(k) === "on";

  must(
    await db()
      .from("members")
      .update({
        name,
        notify_procurement: on("notifyProcurement"),
        notify_testing: on("notifyTesting"),
        notify_finance: on("notifyFinance"),
        notify_team: on("notifyTeam"),
        notify_own: on("notifyOwn"),
      })
      .eq("id", me.id),
    "saving your profile",
  );
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

export async function updateTeamSettings(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await requireMember();
  if (!isAdmin(me)) return { error: ADMIN_ERROR };

  const shortName = String(fd.get("shortName") ?? "").trim().slice(0, 24);
  const projectTitle = String(fd.get("projectTitle") ?? "").trim().slice(0, 200);
  const teamName = String(fd.get("teamName") ?? "").trim().slice(0, 80);
  const budget = parsePeso(fd.get("budget"));
  if (!shortName) return { error: "The short name can't be empty." };
  if (budget === null) return { error: "Budget should be a number like 8000, or blank for none." };

  await saveSettings({ shortName, projectTitle, teamName, budget });
  await logActivity({
    actorId: me.id,
    kind: "settings",
    message: `updated team settings${budget ? ` (budget ${formatPeso(budget)})` : ""}`,
  });
  revalidatePath("/", "layout");
  return { ok: Date.now(), message: "Saved." };
}

export async function sendTestEmail(_prev: SettingsState): Promise<SettingsState> {
  const me = await requireMember();
  const res = await notifyMemberNow(me, {
    subject: "Test email",
    heading: "Email notifications are working",
    body: ["If you can read this, the tracker can reach your inbox. You can close this email."],
    cta: { label: "Open the tracker", path: "/" },
  });
  if (!res.ok) return { error: `Sending failed: ${res.error}` };
  return {
    message: isEmailConfigured()
      ? `Sent to ${me.email}. Check your inbox (and spam folder).`
      : "SMTP isn't configured, so the email was printed in the server terminal instead.",
  };
}
