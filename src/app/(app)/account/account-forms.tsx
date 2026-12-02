"use client";

import { useActionState } from "react";
import { sendTestEmail, updateAccount, type AccountState } from "@/actions/account";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { IconMail } from "@/components/icons";

export function AccountForm({ name }: { name: string }) {
  const [state, action] = useActionState<AccountState, FormData>(updateAccount, {});
  return (
    <form action={action} className="space-y-4 p-4">
      <div>
        <label className="label" htmlFor="name">
          Your name
        </label>
        <input id="name" name="name" className="input sm:max-w-xs" defaultValue={name} required maxLength={80} />
        <p className="mt-1 text-xs text-muted">Shown to teammates in every project you&apos;re in.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

export function TestEmailButton() {
  const [state, action] = useActionState<AccountState, FormData>(sendTestEmail, {});
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className="btn btn-secondary" pendingText="Sending…">
        <IconMail size={16} /> Send me a test email
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
