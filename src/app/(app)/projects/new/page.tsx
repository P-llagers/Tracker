import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { IconArrowLeft } from "@/components/icons";
import { GeneralShell } from "@/components/shell";
import { NewProjectForm } from "./new-project-form";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  const user = await requireUser();
  return (
    <GeneralShell userName={user.name}>
      <div className="mx-auto max-w-xl">
        <Link href="/" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
          <IconArrowLeft size={16} /> Your projects
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">New project</h1>
        <p className="mt-1 mb-5 text-sm text-muted">
          You&apos;ll be the admin. Next you can import components from a spreadsheet and invite your groupmates.
        </p>
        <NewProjectForm />
      </div>
    </GeneralShell>
  );
}
