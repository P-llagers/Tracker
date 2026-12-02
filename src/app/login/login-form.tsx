"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/actions/auth";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export function LoginForm({ initialEmail, next }: { initialEmail: string; next: string }) {
  const [state, action] = useActionState<LoginState, FormData>(loginAction, { step: "email", email: initialEmail });

  if (state.step === "code") {
    return (
      <form action={action} className="space-y-4">
        <input type="hidden" name="email" value={state.email} />
        <input type="hidden" name="next" value={next} />
        <FormMessage state={state} />
        <div>
          <label htmlFor="code" className="label">
            Sign-in code
          </label>
          <input
            id="code"
            name="code"
            className="input tabular text-center text-2xl tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={12}
            placeholder="••••••"
            autoFocus
            required
          />
        </div>
        <SubmitButton name="intent" value="verify" className="btn btn-primary w-full" pendingText="Checking…">
          Sign in
        </SubmitButton>
        <div className="flex justify-between text-sm">
          <SubmitButton name="intent" value="reset" skipValidation className="btn btn-ghost btn-sm" pendingText="…">
            Different email
          </SubmitButton>
          <SubmitButton name="intent" value="request" skipValidation className="btn btn-ghost btn-sm" pendingText="Sending…">
            Send a new code
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state.error ? state : undefined} />
      <div>
        <label htmlFor="email" className="label">
          Your email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="input"
          autoComplete="email"
          defaultValue={state.email}
          placeholder="you@gmail.com"
          autoFocus
          required
        />
      </div>
      <SubmitButton name="intent" value="request" className="btn btn-primary w-full" pendingText="Sending code…">
        Email me a code
      </SubmitButton>
    </form>
  );
}
