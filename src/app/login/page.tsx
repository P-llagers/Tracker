import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { ConfigProblem, missingConfig } from "@/components/config-check";
import { IconWaves } from "@/components/icons";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ email?: string; next?: string }> }) {
  await connection();
  const missing = missingConfig();
  if (missing.length) return <ConfigProblem missing={missing} />;

  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCurrentUser()) redirect(next);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-fg">
            <IconWaves size={26} />
          </span>
          <h1 className="text-xl font-bold">Thesis Tracker</h1>
          <p className="mt-1 text-sm text-muted">Components, expenses and testing for your thesis team</p>
        </div>
        <div className="card p-5">
          <LoginForm initialEmail={sp.email ?? ""} next={next} />
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          No password needed — we email you a one-time code. New here? Just enter your email.
        </p>
      </div>
    </main>
  );
}
