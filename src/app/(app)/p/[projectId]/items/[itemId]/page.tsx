import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteItem } from "@/actions/items";
import { canEdit, requireProject } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { projectPath } from "@/lib/paths";
import { getActivity, getAttachments, getItem, getItems, getMembers, memberNameMap } from "@/lib/queries";
import { ActivityFeed } from "@/components/activity-feed";
import { SubmitButton } from "@/components/form-bits";
import { IconArrowLeft, IconCheck, IconExternal, IconTrash } from "@/components/icons";
import { Card, Notice, StatusBadge, TestBadge } from "@/components/ui";
import { ItemForm } from "../item-form";
import { Attachments } from "./attachments";

type Params = Promise<{ projectId: string; itemId: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { projectId, itemId } = await params;
  const { project } = await requireProject(projectId);
  const item = await getItem(project.id, Number(itemId));
  return { title: item?.name ?? "Component" };
}

export default async function ItemPage({ params, searchParams }: { params: Params; searchParams: Promise<{ saved?: string }> }) {
  const { projectId, itemId } = await params;
  const { project, me } = await requireProject(projectId);
  const id = Number(itemId);
  if (!Number.isInteger(id)) notFound();

  const [item, items, members, history, files, sp] = await Promise.all([
    getItem(project.id, id),
    getItems(project.id),
    getMembers(project.id),
    getActivity(project.id, { itemId: id, limit: 100 }),
    getAttachments(project.id, id),
    searchParams,
  ]);
  if (!item) notFound();

  const names = memberNameMap(members);
  const editable = canEdit(me);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={projectPath(project.id, "/items")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <IconArrowLeft size={16} /> Components
      </Link>

      <div className="mb-5 min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{item.name}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge status={item.status} />
          <TestBadge status={item.testStatus} />
          {item.link ? (
            <a href={item.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              Open product page <IconExternal size={13} />
            </a>
          ) : null}
        </div>
      </div>

      {sp.saved ? (
        <div className="mb-4">
          <Notice tone="ok">
            <span className="inline-flex items-center gap-1.5">
              <IconCheck size={16} /> Saved. Teammates who follow this kind of update were emailed.
            </span>
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <ItemForm
          key={item.updatedAt}
          projectId={project.id}
          item={item}
          members={members}
          categories={[...new Set([...items.map((i) => i.category).filter(Boolean), ...DEFAULT_CATEGORIES])].sort()}
          suppliers={[...new Set(["Shopee", "Lazada", ...items.map((i) => i.supplier).filter(Boolean)])].sort()}
          editable={editable}
        />

        <aside className="space-y-5">
          <Attachments projectId={project.id} itemId={item.id} files={files} editable={editable} names={Object.fromEntries(names)} />

          <Card title="Details">
            <dl className="space-y-2 p-4 text-sm">
              <Row label="Added">
                {formatDateTime(item.createdAt)}
                {item.createdBy ? ` by ${names.get(item.createdBy) ?? "?"}` : ""}
              </Row>
              <Row label="Ordered">{formatDateTime(item.orderedAt)}</Row>
              <Row label="Received">{formatDateTime(item.receivedAt)}</Row>
              <Row label="Tested">
                {formatDateTime(item.testedAt)}
                {item.testedBy ? ` by ${names.get(item.testedBy) ?? "?"}` : ""}
              </Row>
            </dl>
          </Card>

          <Card title="History">
            <ActivityFeed entries={history} names={names} projectId={project.id} linkItems={false} empty="No changes recorded yet." />
          </Card>

          {editable ? (
            <form action={deleteItem}>
              <input type="hidden" name="projectId" value={project.id} />
              <input type="hidden" name="id" value={item.id} />
              <SubmitButton
                className="btn btn-danger w-full"
                pendingText="Deleting…"
                confirm={`Delete "${item.name}"? This also removes its photos and receipts. The history log keeps a record.`}
              >
                <IconTrash size={16} /> Delete component
              </SubmitButton>
            </form>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
