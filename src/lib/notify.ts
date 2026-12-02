import "server-only";
import { after } from "next/server";
import { db } from "./supabase/server";
import { renderEmail, sendEmail, type EmailContent } from "./email";
import { toMember, type Member, type Project } from "./types";

export type Topic = "procurement" | "testing" | "finance" | "team";

const FIELD: Record<Topic, keyof Member> = {
  procurement: "notifyProcurement",
  testing: "notifyTesting",
  finance: "notifyFinance",
  team: "notifyTeam",
};

type Message = Omit<EmailContent, "brand" | "greeting"> & { subject: string };
type Person = { name: string; email: string };

export const APP_NAME = "Thesis Tracker";

function brand(project: Project | null) {
  return project ? `${project.name} · ${APP_NAME}` : APP_NAME;
}

function subjectFor(project: Project | null, subject: string) {
  return project ? `[${project.name}] ${subject}` : subject;
}

/**
 * Emails every active member of the project who follows `topic`, except the person who
 * made the change (unless they opted in to their own notifications). Runs after the
 * response is sent, so the page never waits on the mail server.
 */
export function notifyTeam(project: Project, topic: Topic, actor: { id: number } | null, msg: Message, opts: { skipIds?: number[] } = {}) {
  after(async () => {
    const { data, error } = await db()
      .from("project_members")
      .select("*, profiles(*)")
      .eq("project_id", project.id)
      .eq("active", true);
    if (error) return console.error("Could not load members for notification:", error.message);
    const recipients = (data ?? [])
      .map(toMember)
      .filter(
        (m) =>
          m[FIELD[topic]] === true &&
          !(opts.skipIds ?? []).includes(m.id) &&
          (actor == null || m.id !== actor.id || m.notifyOwn),
      );
    await Promise.all(recipients.map((m) => deliver(m, project, msg)));
  });
}

/** Emails one person regardless of topic preferences (assignments, reminders, invites). Non-blocking. */
export function notifyPerson(person: Person, project: Project | null, msg: Message) {
  after(async () => {
    await deliver(person, project, msg);
  });
}

/** Same as notifyPerson but waits, so the caller can report a failure. */
export function notifyPersonNow(person: Person, project: Project | null, msg: Message) {
  return deliver(person, project, msg);
}

function deliver(person: Person, project: Project | null, msg: Message) {
  const { subject, ...content } = msg;
  const greetingName = firstName(person.name) || person.email.split("@")[0];
  const { html, text } = renderEmail({ ...content, brand: brand(project), greeting: `Hi ${greetingName},` });
  return sendEmail({ to: person.email, subject: subjectFor(project, subject), html, text });
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "";
}
