import Link from "next/link";
import { redirect } from "next/navigation";
import { canEdit, requireMember } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/constants";
import { getItems, getMembers } from "@/lib/queries";
import { IconArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ItemForm } from "../item-form";

export const metadata = { title: "Add component" };

export default async function NewItemPage() {
  const me = await requireMember();
  if (!canEdit(me)) redirect("/items");
  const [items, members] = await Promise.all([getItems(), getMembers()]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/items" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text">
        <IconArrowLeft size={16} /> Components
      </Link>
      <PageHeader title="Add component" />
      <ItemForm
        members={members}
        categories={[...new Set([...items.map((i) => i.category).filter(Boolean), ...DEFAULT_CATEGORIES])].sort()}
        suppliers={[...new Set(["Shopee", "Lazada", ...items.map((i) => i.supplier).filter(Boolean)])].sort()}
        editable
      />
    </div>
  );
}
