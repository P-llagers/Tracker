"use client";

import { useActionState } from "react";
import { sendTestEmail, updateProfile, updateTeamSettings, type SettingsState } from "@/actions/settings";
import type { Member } from "@/lib/types";
import { FormMessage, SubmitButton, Toggle } from "@/components/form-bits";
import { IconMail } from "@/components/icons";

const TOPICS = [
  { name: "notifyProcurement", field: "notifyProcurement", label: "Components & orders", hint: "New components, and when something is ordered, shipped or delivered" },
  { name: "notifyTesting", field: "notifyTesting", label: "Testing", hint: "When a part is marked working or faulty" },
  { name: "notifyFinance", field: "notifyFinance", label: "Money", hint: "Contributions and refunds recorded" },
  { name: "notifyTeam", field: "notifyTeam", label: "Team", hint: "Members added, deactivated or changing the split" },
] as const;

export function ProfileForm({ me }: { me: Member }) {
  const [state, action] = useActionState<SettingsState, FormData>(updateProfile, {});
  return (
    <form action={action} className="space-y-4 p-4">
      <div>
        <label className="label" htmlFor="name">
          Display name
        </label>
        <input id="name" name="name" className="input sm:max-w-xs" defaultValue={me.name} required />
      </div>
      <div>
        <p className="label">Email me about…</p>
        <div className="divide-y divide-border">
          {TOPICS.map((t) => (
            <Toggle key={t.name} name={t.name} label={t.label} hint={t.hint} defaultChecked={me[t.field]} />
          ))}
          <Toggle name="notifyOwn" label="My own changes too" hint="Off = you won't get emails about things you did yourself" defaultChecked={me.notifyOwn} />
        </div>
        <p className="mt-2 text-xs text-muted">
          Assignments (“you&apos;re in charge of…”), payment reminders and sign-in codes are always sent.
        </p>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

export function TeamSettingsForm({
  defaults,
}: {
  defaults: { shortName: string; projectTitle: string; teamName: string; budget: string };
}) {
  const [state, action] = useActionState<SettingsState, FormData>(updateTeamSettings, {});
  return (
    <form action={action} className="space-y-4 p-4">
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
      <div>
        <label className="label" htmlFor="budget">
          Budget cap (₱)
        </label>
        <input id="budget" name="budget" inputMode="decimal" className="input sm:max-w-xs" defaultValue={defaults.budget} placeholder="Leave blank for no budget" />
        <p className="mt-1 text-xs text-muted">Shows a budget bar on the home page and warns when planned buys go over.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Save team settings</SubmitButton>
    </form>
  );
}

export function TestEmailButton() {
  const [state, action] = useActionState<SettingsState, FormData>(sendTestEmail, {});
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className="btn btn-secondary" pendingText="Sending…">
        <IconMail size={16} /> Send me a test email
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
