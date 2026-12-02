"use client";

import { useActionState, useState } from "react";
import { runSetup, type SetupState } from "@/actions/setup";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { IconPlus } from "@/components/icons";

export function SetupForm({
  defaults,
  seedNames,
  seedItemCount,
  adminEmailRequired,
}: {
  defaults: { shortName: string; projectTitle: string; teamName: string };
  seedNames: string[];
  seedItemCount: number;
  adminEmailRequired: boolean;
}) {
  const [state, action] = useActionState<SetupState, FormData>(runSetup, {});
  const [rows, setRows] = useState(seedNames.length || 1);

  return (
    <form action={action} className="space-y-5">
      <section className="card space-y-4 p-5">
        <h2 className="font-bold">Project</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="shortName">
              Short name
            </label>
            <input id="shortName" name="shortName" className="input" defaultValue={defaults.shortName} required />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="teamName">
              Team name
            </label>
            <input id="teamName" name="teamName" className="input" defaultValue={defaults.teamName} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="projectTitle">
            Project title
          </label>
          <input id="projectTitle" name="projectTitle" className="input" defaultValue={defaults.projectTitle} />
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-bold">Team members</h2>
          <p className="text-sm text-muted">
            The first row is you (admin){adminEmailRequired ? " — use the ADMIN_EMAIL address" : ""}. Leave other rows
            blank to add people later.
          </p>
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="grid grid-cols-[1fr_1.6fr] gap-2">
            <input
              name="name"
              className="input"
              placeholder={i === 0 ? "Your name" : "Name"}
              defaultValue={seedNames[i] ?? ""}
              aria-label={`Name, row ${i + 1}`}
              required={i === 0}
            />
            <input
              name="email"
              type="email"
              className="input"
              placeholder={i === 0 ? "Your email" : "Email"}
              aria-label={`Email, row ${i + 1}`}
              required={i === 0}
            />
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows((r) => r + 1)}>
          <IconPlus size={16} /> Add another person
        </button>
      </section>

      <label className="card flex cursor-pointer items-start gap-3 p-5">
        <input type="checkbox" name="importSheet" defaultChecked className="mt-1 h-4 w-4 accent-[var(--accent)]" />
        <span>
          <span className="block font-bold">Import our Google Sheet data</span>
          <span className="block text-sm text-muted">
            Adds the {seedItemCount} components from the sheet (prices, statuses, tested ✓) and each person&apos;s ₱1,996.33
            contribution (matched by row).
          </span>
        </span>
      </label>

      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Setting up…">
        Create tracker
      </SubmitButton>
    </form>
  );
}
