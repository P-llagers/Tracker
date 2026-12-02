import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/** Returns a list of missing environment variables, or an empty list when ready. */
export function missingConfig(): string[] {
  const missing: string[] = [];
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!SUPABASE_PUBLISHABLE_KEY) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SECRET_KEY");
  return missing;
}

export function ConfigProblem({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="card space-y-3 p-6">
        <h1 className="text-lg font-bold">Almost there — connect Supabase</h1>
        <p className="text-sm text-muted">These environment variables are missing:</p>
        <ul className="list-inside list-disc text-sm font-mono">
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          Copy <code>.env.example</code> to <code>.env.local</code>, paste the values from Supabase → Project Settings → API
          Keys, then restart <code>pnpm dev</code>. On Vercel, add them under Settings → Environment Variables and redeploy.
          The README has step-by-step instructions.
        </p>
      </div>
    </main>
  );
}
