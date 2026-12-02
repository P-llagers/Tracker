"use client";

import { useActionState } from "react";
import { saveWelcome, type AccountState } from "@/actions/account";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export function WelcomeForm({ next }: { next: string }) {
  const [state, action] = useActionState<AccountState, FormData>(saveWelcome, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="name" className="label">
          Your name
        </label>
        <input id="name" name="name" className="input" placeholder="e.g. Cliff Alsonado" autoComplete="name" maxLength={80} autoFocus required />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Continue</SubmitButton>
    </form>
  );
}
