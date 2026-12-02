import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser, safeNext } from "@/lib/auth";
import { IconWaves } from "@/components/icons";
import { WelcomeForm } from "./welcome-form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await connection();
  const user = await requireUser();
  const next = safeNext((await searchParams).next);
  if (user.name) redirect(next);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-fg">
            <IconWaves size={26} />
          </span>
          <h1 className="text-xl font-bold">Welcome to Thesis Tracker</h1>
          <p className="mt-1 text-sm text-muted">What should your teammates call you?</p>
        </div>
        <div className="card p-5">
          <WelcomeForm next={next} />
        </div>
      </div>
    </main>
  );
}
