import "server-only";
import { after } from "next/server";
import { db } from "./supabase/server";
import { toMember, type Member } from "./types";
import { renderEmail, sendEmail, type EmailContent } from "./email";
import { brandName, getSettings } from "./settings";

export type Topic = "procurement" | "testing" | "finance" | "team";

export const TOPICS: { value: Topic; field: keyof Member; label: string; hint: string }[] = [
  {
    value: "procurement",
    field: "notifyProcurement",
    label: "Components & orders",
    hint: "New components and order status changes (ordered, delivered…)",
  },
  { value: "testing", field: "notifyTesting", label: "Testing", hint: "When a part is marked working or faulty" },
  {
    value: "finance",
    field: "notifyFinance",
    label: "Money",
    hint: "Contributions and refunds recorded for the team",
  },
  { value: "team", field: "notifyTeam", label: "Team", hint: "Members joining or leaving" },
];

type Message = Omit<EmailContent, "brand" | "greeting"> & { subject: string };

/**
 * Emails every active member subscribed to `topic`, except the person who made the change
 * (unless they opted in to their own notifications). Runs after the response is sent so
 * the UI never waits on the mail server.
 */
export function notifyTeam(topic: Topic, actor: Member | null, msg: Message, opts: { skipIds?: number[] } = {}) {
  const field = TOPICS.find((t) => t.value === topic)!.field;
  after(async () => {
    const settings = await getSettings();
    const { data, error } = await db().from("members").select("*").eq("active", true);
    if (error) return console.error("Could not load members for notification:", error.message);
    const all = (data ?? []).map(toMember);
    const recipients = all.filter(
      (m) =>
        m[field] === true &&
        !(opts.skipIds ?? []).includes(m.id) &&
        (actor == null || m.id !== actor.id || m.notifyOwn),
    );
    await Promise.all(recipients.map((m) => deliver(m, msg, brandName(settings), settings.shortName)));
  });
}

/** Emails one specific member regardless of their topic preferences (assignments, reminders, invites). */
export function notifyMember(member: Pick<Member, "name" | "email">, msg: Message) {
  after(async () => {
    const settings = await getSettings();
    await deliver(member, msg, brandName(settings), settings.shortName);
  });
}

/** Same as notifyMember but waits for the result, so the caller can report failures. */
export async function notifyMemberNow(member: Pick<Member, "name" | "email">, msg: Message) {
  const settings = await getSettings();
  return deliver(member, msg, brandName(settings), settings.shortName);
}

async function deliver(member: Pick<Member, "name" | "email">, msg: Message, brand: string, shortName: string) {
  const { subject, ...content } = msg;
  const { html, text } = renderEmail({ ...content, brand, greeting: `Hi ${firstName(member.name)},` });
  return sendEmail({ to: member.email, subject: `[${shortName}] ${subject}`, html, text });
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}
