import Link from "next/link";
import { canEdit, requireMember } from "@/lib/auth";
import { getAttachmentCounts, getItems, getMembers } from "@/lib/queries";
import { IconDownload, IconPlus } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ItemsBrowser } from "./items-browser";

export const metadata = { title: "Components" };

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const me = await requireMember();
  const [items, members, counts, sp] = await Promise.all([getItems(), getMembers(), getAttachmentCounts(), searchParams]);

  return (
    <>
      <PageHeader
        title="Components"
        subtitle="Everything we need to build, buy and test."
        actions={
          <>
            <a href="/export/items" className="btn btn-secondary">
              <IconDownload size={16} /> CSV
            </a>
            {canEdit(me) ? (
              <Link href="/items/new" className="btn btn-primary">
                <IconPlus size={16} /> Add
              </Link>
            ) : null}
          </>
        }
      />
      <ItemsBrowser
        items={items}
        members={members.map((m) => ({ id: m.id, name: m.name }))}
        attachmentCounts={counts}
        editable={canEdit(me)}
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
