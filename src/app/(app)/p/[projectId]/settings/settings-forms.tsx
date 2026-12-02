"use client";

import { useActionState } from "react";
import { updateMyNotifications, type AccountState } from "@/actions/account";
import { deleteProject, leaveProject, updateProject, type ProjectState } from "@/actions/projects";
import type { Member } from "@/lib/types";
import { FormMessage, SubmitButton, Toggle } from "@/components/form-bits";
import { ProjectFields } from "@/app/(app)/projects/new/new-project-form";

const TOPICS = [
  { name: "notifyProcurement", field: "notifyProcurement", label: "Components & orders", hint: "New components, and when something is ordered, shipped or delivered" },
  { name: "notifyTesting", field: "notifyTesting", label: "Testing", hint: "When a part is marked working or faulty" },
  { name: "notifyFinance", field: "notifyFinance", label: "Money", hint: "Contributions and refunds recorded" },
  { name: "notifyTeam", field: "notifyTeam", label: "Team", hint: "People joining, leaving or changing the cost split" },
] as const;

export function MyNotificationsForm({ projectId, me }: { projectId: number; me: Member }) {
  const [state, action] = useActionState<AccountState, FormData>(updateMyNotifications, {});
  return (
    <form action={action} className="space-y-3 p-4">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="divide-y divide-border">
        {TOPICS.map((t) => (
          <Toggle key={t.name} name={t.name} label={t.label} hint={t.hint} defaultChecked={me[t.field]} />
        ))}
        <Toggle name="notifyOwn" label="My own changes too" hint="Off = no emails about things you did yourself" defaultChecked={me.notifyOwn} />
      </div>
      <p className="text-xs text-muted">Invitations, assignments (“you&apos;re in charge of…”) and payment reminders are always sent.</p>
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

export function ProjectSettingsForm({
  projectId,
  defaults,
}: {
  projectId: number;
  defaults: { name: string; title: string; teamName: string; budget: string };
}) {
  const [state, action] = useActionState<ProjectState, FormData>(updateProject, {});
  return (
    <form action={action} className="space-y-4 p-4">
      <input type="hidden" name="projectId" value={projectId} />
      <ProjectFields defaults={defaults} />
      <FormMessage state={state} />
      <SubmitButton>Save project details</SubmitButton>
    </form>
  );
}

export function LeaveProjectForm({ projectId }: { projectId: number }) {
  const [state, action] = useActionState<ProjectState, FormData>(leaveProject, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="projectId" value={projectId} />
      <p className="text-sm">
        <b>Leave project.</b> <span className="text-muted">You lose access; your payments and history stay in the records.</span>
      </p>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-secondary btn-sm" pendingText="Leaving…" confirm="Leave this project?">
        Leave project
      </SubmitButton>
    </form>
  );
}

export function DeleteProjectForm({ projectId, projectName }: { projectId: number; projectName: string }) {
  const [state, action] = useActionState<ProjectState, FormData>(deleteProject, {});
  return (
    <form action={action} className="space-y-2 rounded-lg border border-bad-fg/30 p-3">
      <input type="hidden" name="projectId" value={projectId} />
      <p className="text-sm">
        <b className="text-bad-fg">Delete project.</b>{" "}
        <span className="text-muted">Permanently deletes all components, photos, money records and history for everyone. Can&apos;t be undone.</span>
      </p>
      <label className="label" htmlFor="confirm-delete">
        Type <b>{projectName}</b> to confirm
      </label>
      <input id="confirm-delete" name="confirm" className="input sm:max-w-xs" autoComplete="off" />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-danger btn-sm" pendingText="Deleting…">
        Delete forever
      </SubmitButton>
    </form>
  );
}
