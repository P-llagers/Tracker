"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { quickUpdateItem } from "@/actions/items";
import { ORDER_STATUSES, orderStatus, PENDING_STATUSES, RECEIVED_STATUSES, TEST_STATUSES, testStatus } from "@/lib/constants";
import { isPurchased, itemCost } from "@/lib/finance";
import { formatPeso } from "@/lib/format";
import type { Item } from "@/lib/types";
import { IconExternal, IconPaperclip, IconSearch } from "@/components/icons";
import { Empty, StatusBadge, TestBadge, toneClass } from "@/components/ui";

type Filters = { q: string; status: string; test: string; category: string; short: boolean };
type Sort = "added" | "name" | "cost" | "status";

const STATUS_GROUPS = [
  { value: "all", label: "All" },
  { value: "to_order", label: "To order" },
  { value: "pending", label: "On the way" },
  { value: "received", label: "Received" },
];

function inGroup(item: Item, group: string) {
  if (group === "all") return true;
  if (group === "pending") return PENDING_STATUSES.includes(item.status);
  if (group === "received") return RECEIVED_STATUSES.includes(item.status);
  return item.status === group;
}

const STATUS_ORDER: Record<string, number> = Object.fromEntries(ORDER_STATUSES.map((s, i) => [s.value, i]));

export function ItemsBrowser({
  projectId,
  items,
  members,
  attachmentCounts,
  editable,
  initial,
}: {
  projectId: number;
  items: Item[];
  members: { id: number; name: string }[];
  attachmentCounts: Record<number, number>;
  editable: boolean;
  initial: Filters;
}) {
  const [f, setF] = useState<Filters>(initial);
  const [sort, setSort] = useState<Sort>("added");
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);

  // Keep the URL in sync so Back / refresh / sharing a link keeps the same filters.
  useEffect(() => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.status !== "all") p.set("status", f.status);
    if (f.test !== "all") p.set("test", f.test);
    if (f.category !== "all") p.set("category", f.category);
    if (f.short) p.set("view", "short");
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [f]);

  const categories = useMemo(
    () => [...new Set(items.map((i) => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const visible = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        inGroup(i, f.status) &&
        (f.test === "all" || i.testStatus === f.test) &&
        (f.category === "all" || i.category === f.category) &&
        (!f.short || (i.quantityNeeded != null && i.quantityNeeded > i.quantity)) &&
        (!q || [i.name, i.category, i.supplier, i.notes, i.testNotes].some((s) => s.toLowerCase().includes(q))),
    );
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "cost") sorted.sort((a, b) => itemCost(b) - itemCost(a));
    if (sort === "status") sorted.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name));
    return sorted;
  }, [items, f, sort]);

  const totals = useMemo(() => {
    let spent = 0;
    let planned = 0;
    let qty = 0;
    for (const i of visible) {
      qty += i.quantity;
      if (isPurchased(i.status)) spent += itemCost(i);
      else planned += itemCost(i);
    }
    return { spent, planned, qty };
  }, [visible]);

  const set = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));
  const filtered = f.q || f.status !== "all" || f.test !== "all" || f.category !== "all" || f.short;

  return (
    <div className="space-y-3">
      {/* Status chips */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter by order status">
        {STATUS_GROUPS.map((g) => {
          const count = items.filter((i) => inGroup(i, g.value)).length;
          const active = f.status === g.value;
          return (
            <button
              key={g.value}
              type="button"
              onClick={() => set({ status: g.value })}
              aria-pressed={active}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                active ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-muted hover:text-text"
              }`}
            >
              {g.label} <span className="tabular opacity-70">{count}</span>
            </button>
          );
        })}
        {f.short ? (
          <button type="button" onClick={() => set({ short: false })} className="shrink-0 rounded-full bg-warn-bg px-3 py-1.5 text-sm font-semibold text-warn-fg">
            Short on quantity ✕
          </button>
        ) : null}
      </div>

      {/* Search + selects */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_auto_auto_auto]">
        <label className="relative col-span-2 md:col-span-1">
          <span className="sr-only">Search</span>
          <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Search name, supplier, notes…"
            className="input pl-9"
          />
        </label>
        <select className="input md:w-44" value={f.category} onChange={(e) => set({ category: e.target.value })} aria-label="Category">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="input md:w-40" value={f.test} onChange={(e) => set({ test: e.target.value })} aria-label="Test result">
          <option value="all">Any test result</option>
          {TEST_STATUSES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <select className="input col-span-2 md:col-span-1 md:w-40" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="added">Sort: Order added</option>
          <option value="name">Sort: Name</option>
          <option value="cost">Sort: Highest cost</option>
          <option value="status">Sort: Status</option>
        </select>
      </div>

      {!visible.length ? (
        <div className="card">
          <Empty>
            {items.length ? "No components match these filters." : "No components yet — add one, or import a CSV / Excel file."}
            {filtered ? (
              <>
                {" "}
                <button
                  className="font-semibold text-primary"
                  onClick={() => setF({ q: "", status: "all", test: "all", category: "all", short: false })}
                >
                  Clear filters
                </button>
              </>
            ) : null}
          </Empty>
        </div>
      ) : (
        <>
          {/* Phone: cards */}
          <ul className="space-y-2 md:hidden">
            {visible.map((i) => (
              <li key={i.id} className="card p-3">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/p/${projectId}/items/${i.id}`} className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{i.name}</p>
                    <p className="truncate text-xs text-muted">
                      {[i.category, i.supplier].filter(Boolean).join(" · ") || "No category"}
                    </p>
                  </Link>
                  <div className="text-right">
                    <p className={`tabular font-bold ${isPurchased(i.status) ? "" : "text-muted"}`}>{formatPeso(itemCost(i))}</p>
                    <p className="tabular text-xs text-muted">
                      <QtyText item={i} /> × {formatPeso(i.unitPrice)}
                    </p>
                  </div>
                </div>
                {i.notes ? <p className="mt-1.5 line-clamp-2 text-xs text-muted">{i.notes}</p> : null}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <StatusControl projectId={projectId} item={i} editable={editable} />
                  <TestControl projectId={projectId} item={i} editable={editable} />
                  {i.assignedTo ? <span className="text-xs text-muted">· {names.get(i.assignedTo)}</span> : null}
                  {attachmentCounts[i.id] ? (
                    <span className="flex items-center gap-0.5 text-xs text-muted">
                      <IconPaperclip size={12} />
                      {attachmentCounts[i.id]}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {/* Laptop: table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs tracking-wide text-muted uppercase">
                  <th className="px-4 py-2.5 font-semibold">Component</th>
                  <th className="px-3 py-2.5 font-semibold">Supplier</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Unit</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 font-semibold">Order status</th>
                  <th className="px-3 py-2.5 font-semibold">Tested</th>
                  <th className="px-3 py-2.5 font-semibold">In charge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((i) => (
                  <tr key={i.id} className="align-top hover:bg-surface-2">
                    <td className="max-w-80 px-4 py-2.5">
                      <Link href={`/p/${projectId}/items/${i.id}`} className="font-semibold hover:text-primary hover:underline">
                        {i.name}
                      </Link>
                      {attachmentCounts[i.id] ? (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-muted" title="Attachments">
                          <IconPaperclip size={12} />
                          {attachmentCounts[i.id]}
                        </span>
                      ) : null}
                      <p className="text-xs text-muted">{i.category || "No category"}</p>
                      {i.notes ? <p className="mt-0.5 line-clamp-1 text-xs text-muted/80">{i.notes}</p> : null}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {i.link ? (
                        <a href={i.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                          {i.supplier || "Link"} <IconExternal size={12} />
                        </a>
                      ) : (
                        i.supplier || <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">
                      <QtyText item={i} />
                    </td>
                    <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{formatPeso(i.unitPrice)}</td>
                    <td className={`tabular px-3 py-2.5 text-right font-semibold whitespace-nowrap ${isPurchased(i.status) ? "" : "text-muted"}`}>
                      {formatPeso(itemCost(i))}
                      {i.shippingFee ? <p className="text-xs font-normal text-muted">incl. {formatPeso(i.shippingFee)} ship</p> : null}
                    </td>
                    <td className="px-3 py-2">
                      <StatusControl projectId={projectId} item={i} editable={editable} />
                    </td>
                    <td className="px-3 py-2">
                      <TestControl projectId={projectId} item={i} editable={editable} />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">{i.assignedTo ? names.get(i.assignedTo) : "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border font-bold">
                  <td className="px-4 py-3">
                    {visible.length} {visible.length === 1 ? "item" : "items"}
                  </td>
                  <td />
                  <td className="tabular px-3 py-3 text-right">{totals.qty}</td>
                  <td />
                  <td className="tabular px-3 py-3 text-right">{formatPeso(totals.spent)}</td>
                  <td colSpan={3} className="px-3 py-3 text-xs font-normal text-muted">
                    {totals.planned ? `+ ${formatPeso(totals.planned)} estimated for items still to order` : "spent"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="tabular text-center text-sm text-muted md:hidden">
            {visible.length} items · {formatPeso(totals.spent)} spent
            {totals.planned ? ` · + ${formatPeso(totals.planned)} est.` : ""}
          </p>
        </>
      )}
    </div>
  );
}

function QtyText({ item }: { item: Item }) {
  const short = item.quantityNeeded != null && item.quantityNeeded > item.quantity;
  return (
    <span className={short ? "font-semibold text-warn-fg" : ""} title={short ? `Need ${item.quantityNeeded}` : undefined}>
      {item.quantity}
      {item.quantityNeeded != null && item.quantityNeeded !== item.quantity ? `/${item.quantityNeeded}` : ""}
    </span>
  );
}

/** A select that looks like a status pill and saves instantly. */
function InlineSelect({
  value,
  options,
  onSave,
  label,
}: {
  value: string;
  options: readonly { value: string; label: string; tone: Parameters<typeof toneClass>[0] }[];
  onSave: (v: string) => Promise<{ error?: string }>;
  label: string;
}) {
  const [current, setCurrent] = useState(value);
  const [pending, start] = useTransition();
  useEffect(() => setCurrent(value), [value]);
  const tone = options.find((o) => o.value === current)?.tone ?? "neutral";

  return (
    <select
      aria-label={label}
      value={current}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        const prev = current;
        setCurrent(next);
        start(async () => {
          const res = await onSave(next);
          if (res.error) {
            setCurrent(prev);
            alert(res.error);
          }
        });
      }}
      className={`cursor-pointer appearance-none rounded-full border-0 py-1 pr-2.5 pl-2.5 text-xs font-semibold ${toneClass(tone)} ${
        pending ? "opacity-60" : ""
      }`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function StatusControl({ projectId, item, editable }: { projectId: number; item: Item; editable: boolean }) {
  if (!editable) return <StatusBadge status={item.status} />;
  return (
    <InlineSelect
      label={`Order status of ${item.name}`}
      value={orderStatus(item.status).value}
      options={ORDER_STATUSES}
      onSave={(v) => quickUpdateItem(projectId, item.id, "status", v)}
    />
  );
}

function TestControl({ projectId, item, editable }: { projectId: number; item: Item; editable: boolean }) {
  if (!editable) return <TestBadge status={item.testStatus} />;
  return (
    <InlineSelect
      label={`Test result of ${item.name}`}
      value={testStatus(item.testStatus).value}
      options={TEST_STATUSES}
      onSave={(v) => quickUpdateItem(projectId, item.id, "testStatus", v)}
    />
  );
}
