import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ConfigProblem, missingConfig } from "@/components/config-check";
import { hasAnyMember } from "@/lib/queries";
import { SEED_ITEMS, SEED_MEMBERS, SEED_SETTINGS } from "@/lib/seed-data";
import { IconWaves } from "@/components/icons";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Set up" };

export default async function SetupPage() {
  await connection();
  const missing = missingConfig();
  if (missing.length) return <ConfigProblem missing={missing} />;
  if (await hasAnyMember()) redirect("/login");

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-fg">
          <IconWaves size={24} />
        </span>
        <div>
          <h1 className="text-xl font-bold">Set up your tracker</h1>
          <p className="text-sm text-muted">One-time setup. You&apos;ll be the admin.</p>
        </div>
      </div>
      <SetupForm
        defaults={SEED_SETTINGS}
        seedNames={SEED_MEMBERS.map((m) => m.name)}
        seedItemCount={SEED_ITEMS.length}
        adminEmailRequired={Boolean(process.env.ADMIN_EMAIL)}
      />
    </main>
  );
}
