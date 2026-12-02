import Link from "next/link";
import { redirect } from "next/navigation";
import { canEdit, requireProject } from "@/lib/auth";
import { projectPath } from "@/lib/paths";
import { getItems, getMembers } from "@/lib/queries";
import { IconArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ImportWizard } from "./import-wizard";

export const metadata = { title: "Import components" };

export default async function ImportPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { project, me } = await requireProject((await params).projectId);
  if (!canEdit(me)) redirect(projectPath(project.id, "/items"));
  const [items, members] = await Promise.all([getItems(project.id), getMembers(project.id)]);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={projectPath(project.id, "/items")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <IconArrowLeft size={16} /> Components
      </Link>
      <PageHeader
        title="Import components"
        subtitle="Optional — bring in a list you already have in Google Sheets or Excel. You'll check everything before it's saved."
      />
      <ImportWizard
        projectId={project.id}
        members={members.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name }))}
        existingNames={items.map((i) => i.name.trim().toLowerCase())}
      />
    </div>
  );
}
