import type { ReactNode } from "react";
import { AppHeader } from "./nav";

/** Page frame for signed-in pages that aren't inside a project (home, new project, account). */
export function GeneralShell({ userName, children }: { userName: string; children: ReactNode }) {
  return (
    <>
      <AppHeader userName={userName} />
      <main className="mx-auto max-w-4xl px-4 pt-6 pb-16">{children}</main>
    </>
  );
}
