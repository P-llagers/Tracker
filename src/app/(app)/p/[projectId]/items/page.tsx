import Link from "next/link";
import { canEdit, requireProject } from "@/lib/auth";
import { projectPath } from "@/lib/paths";
import { getAttachmentCounts, getItems, getMembers } from "@/lib/queries";
import { IconDownload, IconPlus, IconUpload } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ItemsBrowser } from "./items-browser";

export const metadata = { title: "Components" };

export default async function ItemsPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { project, me } = await requireProject((await params).projectId);
  const [items, members, counts, sp] = await Promise.all([
    getItems(project.id),
    getMembers(project.id),
    getAttachmentCounts(project.id),
    searchParams,
  ]);
  const base = projectPath(project.id);
  const editable = canEdit(me);

  return (
    <>
      <PageHeader
        title="Components"
        subtitle="Everything you need to build, buy and test."
        actions={
          <>
            <a href={`${base}/export/items`} className="btn btn-secondary" title="Download as CSV">
              <IconDownload size={16} /> <span className="hidden sm:inline">Export</span>
            </a>
            {editable ? (
              <Link href={`${base}/items/import`} className="btn btn-secondary" title="Import CSV or Excel">
                <IconUpload size={16} /> <span className="hidden sm:inline">Import</span>
              </Link>
            ) : null}
            {editable ? (
              <Link href={`${base}/items/new`} className="btn btn-primary">
                <IconPlus size={16} /> Add
              </Link>
            ) : null}
          </>
        }
      />
      <ItemsBrowser
        projectId={project.id}
        items={items}
        members={members.map((m) => ({ id: m.id, name: m.name }))}
        attachmentCounts={counts}
        editable={editable}
        initial={{
          q: sp.q ?? "",
          status: sp.status ?? "all",
          test: sp.test ?? "all",
          category: sp.category ?? "all",
          short: sp.view === "short",
        }}
      />
    </>
  );
}
