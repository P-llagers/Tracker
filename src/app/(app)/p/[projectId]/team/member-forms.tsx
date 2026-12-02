"use client";

import { useActionState, useEffect, useRef } from "react";
import { addMember, resendInvite, updateMember, type MemberState } from "@/actions/members";
import { ROLES } from "@/lib/constants";
import type { Member } from "@/lib/types";
import { FormMessage, SubmitButton, Toggle } from "@/components/form-bits";

export function AddMemberForm() {
  const [state, action] = useActionState<MemberState, FormData>(addMember, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state.ok]);

  return (
    <form ref={form} action={action} className="space-y-4 p-4">
      <div>
        <label className="label" htmlFor="new-name">
          Name
        </label>
        <input id="new-name" name="name" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="new-email">
          Email
        </label>
        <input id="new-email" name="email" type="email" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="new-role">
          Role
        </label>
        <select id="new-role" name="role" className="input" defaultValue="member">
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label} — {r.hint}
            </option>
          ))}
        </select>
      </div>
      <Toggle name="splitsCost" label="Shares costs" hint="Include in the equal split. Turn off for your adviser." defaultChecked />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Adding…">
        Add & send invite
      </SubmitButton>
    </form>
  );
}

export function EditMemberForm({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const [state, action] = useActionState<MemberState, FormData>(updateMember, {});
  const [inviteState, inviteAction] = useActionState<MemberState, FormData>(resendInvite, {});

  return (
    <details className="mt-2 pl-12">
      <summary className="cursor-pointer text-xs font-semibold text-primary">Edit</summary>
      <form action={action} className="mt-3 space-y-3 rounded-lg border border-border p-3">
        <input type="hidden" name="id" value={member.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`name-${member.id}`}>
              Name
            </label>
            <input id={`name-${member.id}`} name="name" className="input" defaultValue={member.name} />
          </div>
          <div>
            <label className="label" htmlFor={`role-${member.id}`}>
              Role
            </label>
            <select id={`role-${member.id}`} name="role" className="input" defaultValue={member.role}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="divide-y divide-border">
          <Toggle name="splitsCost" label="Shares costs" defaultChecked={member.splitsCost} />
          <Toggle
            name="active"
            label="Active"
            hint={isSelf ? "You can't deactivate yourself." : "Deactivated members can't sign in or get emails. Their history stays."}
            defaultChecked={member.active}
            disabled={isSelf}
          />
          {isSelf ? <input type="hidden" name="active" value="on" /> : null}
        </div>
        <FormMessage state={state} />
        <SubmitButton className="btn btn-primary btn-sm">Save</SubmitButton>
      </form>
      {!isSelf && member.active ? (
        <form action={inviteAction} className="mt-2 flex items-center gap-2">
          <input type="hidden" name="id" value={member.id} />
          <SubmitButton className="btn btn-ghost btn-sm" pendingText="Sending…">
            Re-send invite email
          </SubmitButton>
          <FormMessage state={inviteState} />
        </form>
      ) : null}
    </details>
  );
}
