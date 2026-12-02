"use client";

import { useActionState } from "react";
import { createProject, type ProjectState } from "@/actions/projects";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export function ProjectFields({
  defaults,
}: {
  defaults?: { name?: string; title?: string; teamName?: string; budget?: string };
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <div>
          <label className="label" htmlFor="name">
            Short name *
          </label>
          <input id="name" name="name" className="input" defaultValue={defaults?.name} placeholder="e.g. AGOS" maxLength={40} required autoFocus={!defaults} />
          <p className="mt-1 text-xs text-muted">Shown in the menu and email subjects.</p>
        </div>
        <div>
          <label className="label" htmlFor="teamName">
            Team / group name
          </label>
          <input id="teamName" name="teamName" className="input" defaultValue={defaults?.teamName} placeholder="e.g. Team Pillagers" maxLength={80} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="title">
          Full project title
        </label>
        <textarea id="title" name="title" rows={2} className="input" defaultValue={defaults?.title} placeholder="e.g. AGOS — Autonomous Geolocation for Open-Sea Survival" maxLength={250} />
      </div>
      <div>
        <label className="label" htmlFor="budget">
          Budget cap (₱)
        </label>
        <input id="budget" name="budget" inputMode="decimal" className="input sm:max-w-xs" defaultValue={defaults?.budget} placeholder="Optional, e.g. 8000" />
        <p className="mt-1 text-xs text-muted">Shows a budget bar and warns when planned purchases go over.</p>
      </div>
    </>
  );
}

export function NewProjectForm() {
  const [state, action] = useActionState<ProjectState, FormData>(createProject, {});
  return (
    <form action={action} className="card space-y-4 p-5">
      <ProjectFields />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Creating…">
        Create project
      </SubmitButton>
    </form>
  );
}
