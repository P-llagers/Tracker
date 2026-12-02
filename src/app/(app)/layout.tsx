import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ConfigProblem, missingConfig } from "@/components/config-check";
import { RefreshOnFocus } from "@/components/nav";

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const missing = missingConfig();
  if (missing.length) return <ConfigProblem missing={missing} />;

  const user = await requireUser();
  if (!user.name) redirect("/welcome");
  return (
    <>
      {children}
      <RefreshOnFocus />
    </>
  );
}
