"use server";

import { redirect } from "next/navigation";
import { ensureAuthUser, findMemberByEmail, isValidEmail, normalizeEmail } from "@/lib/auth";
import { createAuthClient } from "@/lib/supabase/server";

export type LoginState = {
  step: "email" | "code";
  email?: string;
  error?: string;
  message?: string;
};

/** One action drives the whole sign-in form: request a code → verify it. */
export async function loginAction(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const intent = fd.get("intent");
  const email = normalizeEmail(fd.get("email"));

  if (intent === "reset") return { step: "email", email };

  if (!isValidEmail(email)) return { step: "email", email, error: "Enter a valid email address." };

  if (intent === "verify") {
    const token = String(fd.get("code") ?? "").replace(/\D/g, "");
    if (token.length < 6) return { step: "code", email, error: "Enter the code from the email." };

    const supabase = await createAuthClient();
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) {
      return {
        step: "code",
        email,
        error: /expired|invalid/i.test(error.message)
          ? "That code is wrong or has expired. Check the latest email, or send a new code."
          : error.message,
      };
    }
    redirect("/");
  }

  // intent === "request" (or "resend")
  const member = await findMemberByEmail(email);
  if (!member || !member.active) {
    return {
      step: "email",
      email,
      error: "That email isn't on the team. Ask an admin to add you on the Team page.",
    };
  }

  try {
    await ensureAuthUser(email);
  } catch (err) {
    return { step: "email", email, error: err instanceof Error ? err.message : String(err) };
  }

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) {
    const rateLimited = /security purposes|rate limit|after \d+ seconds/i.test(error.message);
    if (rateLimited) {
      return {
        step: "code",
        email,
        message: "A code was sent moments ago — check your inbox and spam. You can request another in a minute.",
      };
    }
    return { step: "email", email, error: `Couldn't send the code: ${error.message}` };
  }

  return { step: "code", email, message: `We emailed a sign-in code to ${email}.` };
}

export async function signOut() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect("/login");
}
