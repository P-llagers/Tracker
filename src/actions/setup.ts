"use server";

import { redirect } from "next/navigation";
import { ensureAuthUser, isValidEmail, normalizeEmail } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { notifyMember } from "@/lib/notify";
import { hasAnyMember } from "@/lib/queries";
import { SEED_ITEMS, SEED_MEMBERS } from "@/lib/seed-data";
import { saveSettings } from "@/lib/settings";
import { db, must } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";

export type SetupState = { error?: string };

export async function runSetup(_prev: SetupState, fd: FormData): Promise<SetupState> {
  if (await hasAnyMember()) redirect("/login");

  const shortName = String(fd.get("shortName") ?? "").trim() || "Thesis";
  const projectTitle = String(fd.get("projectTitle") ?? "").trim();
  const teamName = String(fd.get("teamName") ?? "").trim();
  const importSheet = fd.get("importSheet") === "on";

  const names = fd.getAll("name").map((v) => String(v).trim());
  const emails = fd.getAll("email").map(normalizeEmail);

  const people: { row: number; name: string; email: string }[] = [];
  for (let i = 0; i < names.length; i++) {
    if (!names[i] && !emails[i]) continue;
    if (!names[i]) return { error: `Row ${i + 1}: enter a name.` };
    if (!isValidEmail(emails[i])) return { error: `Row ${i + 1}: "${emails[i] || "(blank)"}" isn't a valid email.` };
    people.push({ row: i, name: names[i], email: emails[i] });
  }
  if (!people.length || people[0].row !== 0) return { error: "Fill in your own name and email in the first row." };
  if (new Set(people.map((p) => p.email)).size !== people.length) return { error: "Each person needs a different email." };

  // On a public deployment, make sure only the intended person can claim the admin seat.
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  if (process.env.NODE_ENV === "production" && !adminEmail) {
    return { error: "Set the ADMIN_EMAIL environment variable on the server before running setup." };
  }
  if (adminEmail && people[0].email !== adminEmail) {
    return { error: "The first row must use the email set in ADMIN_EMAIL." };
  }

  // Members
  const inserted = must(
    await db()
      .from("members")
      .insert(people.map((p, i) => ({ name: p.name, email: p.email, role: i === 0 ? "admin" : "member" })))
      .select("id, email"),
    "creating members",
  ) as { id: number; email: string }[];
  const idByEmail = new Map(inserted.map((m) => [m.email, Number(m.id)]));
  const adminId = idByEmail.get(people[0].email)!;

  for (const p of people) await ensureAuthUser(p.email);

  await saveSettings({ shortName, projectTitle: projectTitle || undefined, teamName: teamName || undefined });

  if (importSheet) {
    const now = new Date().toISOString();
    must(
      await db()
        .from("items")
        .insert(
          SEED_ITEMS.map((s) => ({
            name: s.name,
            category: s.category,
            supplier: s.supplier,
            quantity: s.quantity,
            quantity_needed: s.quantity,
            unit_price: s.unitPrice,
            status: s.status,
            test_status: s.tested ? "passed" : "untested",
            notes: s.notes,
            created_by: adminId,
            received_at: s.status === "to_order" ? null : now,
            tested_at: s.tested ? now : null,
          })),
        ),
      "importing items",
    );

    const contributions = people
      .map((p) => ({ p, seed: SEED_MEMBERS[p.row] }))
      .filter(({ seed }) => seed && seed.contribution > 0)
      .map(({ p, seed }) => ({
        member_id: idByEmail.get(p.email)!,
        amount: seed.contribution,
        kind: "contribution",
        note: "Carried over from the Google Sheet",
        date: todayISO(),
        recorded_by: adminId,
      }));
    if (contributions.length) must(await db().from("contributions").insert(contributions), "importing contributions");
  }

  await logActivity({
    actorId: adminId,
    kind: "setup",
    message: importSheet
      ? `set up the tracker and imported ${SEED_ITEMS.length} components from the Google Sheet`
      : "set up the tracker",
  });

  for (const p of people.slice(1)) {
    notifyMember(p, {
      subject: `${people[0].name} added you to the team tracker`,
      heading: `You've been added to ${shortName}'s thesis tracker`,
      body: [
        `${people[0].name} set up a shared tracker for components, expenses, testing and contributions.`,
        "Sign in with this email address — we'll send you a one-time code, no password needed.",
      ],
      cta: { label: "Open the tracker", path: "/login" },
    });
  }

  redirect(`/login?email=${encodeURIComponent(people[0].email)}`);
}
