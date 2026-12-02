import Link from "next/link";
import { redirect } from "next/navigation";
import { canEdit, requireProject } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/constants";
import { projectPath } from "@/lib/paths";
import { getItems, getMembers } from "@/lib/queries";
import { IconArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ItemForm } from "../item-form";

export const metadata = { title: "Add component" };

export default async function NewItemPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { project, me } = await requireProject((await params).projectId);
  if (!canEdit(me)) redirect(projectPath(project.id, "/items"));
  const [items, members] = await Promise.all([getItems(project.id), getMembers(project.id)]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={projectPath(project.id, "/items")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <IconArrowLeft size={16} /> Components
      </Link>
      <PageHeader title="Add component" />
      <ItemForm
        projectId={project.id}
        members={members}
        categories={[...new Set([...items.map((i) => i.category).filter(Boolean), ...DEFAULT_CATEGORIES])].sort()}
        suppliers={[...new Set(["Shopee", "Lazada", ...items.map((i) => i.supplier).filter(Boolean)])].sort()}
        editable
      />
    </div>
  );
}
