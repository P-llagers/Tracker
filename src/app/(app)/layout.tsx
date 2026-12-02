import { connection } from "next/server";
import { requireMember } from "@/lib/auth";
import { brandName, getSettings } from "@/lib/settings";
import { ConfigProblem, missingConfig } from "@/components/config-check";
import { RefreshOnFocus, TabBar, TopBar } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const missing = missingConfig();
  if (missing.length) return <ConfigProblem missing={missing} />;

  const [me, settings] = await Promise.all([requireMember(), getSettings()]);
  return (
    <>
      <TopBar brand={brandName(settings)} name={me.name} />
      <main className="pb-safe mx-auto max-w-6xl px-4 pt-5">{children}</main>
      <TabBar />
      <RefreshOnFocus />
    </>
  );
}
