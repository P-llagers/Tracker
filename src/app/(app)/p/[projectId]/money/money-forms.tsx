"use client";

import { useActionState, useEffect, useRef } from "react";
import { addContribution, sendReminder, type MoneyState } from "@/actions/money";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { IconMail } from "@/components/icons";

export function ContributionForm({
  projectId,
  members,
  defaultMemberId,
  today,
}: {
  projectId: number;
  members: { id: number; name: string }[];
  defaultMemberId: number;
  today: string;
}) {
  const [state, action] = useActionState<MoneyState, FormData>(addContribution, {});
  const form = useRef<HTMLFormElement>(null);

  // Clear the amount + note after a successful save, keep member/date for quick repeat entries.
  useEffect(() => {
    if (state.ok && form.current) {
      (form.current.elements.namedItem("amount") as HTMLInputElement).value = "";
      (form.current.elements.namedItem("note") as HTMLInputElement).value = "";
    }
  }, [state.ok]);

  return (
    <form ref={form} action={action} className="space-y-4 p-4">
      <input type="hidden" name="projectId" value={projectId} />
      <div>
        <label className="label" htmlFor="memberId">
          From / to
        </label>
        <select id="memberId" name="memberId" className="input" defaultValue={defaultMemberId}>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="label">Type</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-surface-2">
            <input type="radio" name="kind" value="contribution" defaultChecked className="accent-[var(--primary)]" />
            Put in money
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-surface-2">
            <input type="radio" name="kind" value="refund" className="accent-[var(--primary)]" />
            Got refunded
          </label>
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">
            Amount (₱)
          </label>
          <input id="amount" name="amount" inputMode="decimal" className="input" placeholder="500.00" required />
        </div>
        <div>
          <label className="label" htmlFor="date">
            Date
          </label>
          <input id="date" name="date" type="date" className="input" defaultValue={today} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="note">
          Note
        </label>
        <input id="note" name="note" className="input" placeholder="GCash, cash at lab…" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Save</SubmitButton>
    </form>
  );
}

export function ReminderButton({ projectId, memberId }: { projectId: number; memberId: number }) {
  const [state, action] = useActionState<MoneyState, FormData>(sendReminder, {});
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="memberId" value={memberId} />
      {state.message ? <span className="text-xs text-ok-fg">Sent</span> : null}
      {state.error ? (
        <span className="text-xs text-bad-fg" title={state.error}>
          Failed
        </span>
      ) : null}
      <SubmitButton className="btn btn-secondary btn-sm" pendingText="Sending…">
        <IconMail size={14} /> Remind
      </SubmitButton>
    </form>
  );
}
