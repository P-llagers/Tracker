import Link from "next/link";
import { canEdit, isAdmin, requireProject } from "@/lib/auth";
import { PENDING_STATUSES, RECEIVED_STATUSES } from "@/lib/constants";
import { isPurchased, itemCost } from "@/lib/finance";
import { formatPeso, plural, TIME_ZONE } from "@/lib/format";
import { firstName } from "@/lib/notify";
import { projectPath } from "@/lib/paths";
import { getActivity, getOverview, getProjectInvites, memberNameMap } from "@/lib/queries";
import { ActivityFeed } from "@/components/activity-feed";
import { IconAlert, IconBox, IconCheck, IconChevronRight, IconPlus, IconUpload, IconUsers } from "@/components/icons";
import { Card, Empty, Notice, Stat } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }) {
  const { project } = await requireProject((await params).projectId);
  return { title: project.name };
}

export default async function ProjectOverview({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ new?: string; joined?: string }>;
}) {
  const { project, me } = await requireProject((await params).projectId);
  const base = projectPath(project.id);
  const [{ items, members, finance }, activity, invites, sp] = await Promise.all([
    getOverview(project.id),
    getActivity(project.id, { limit: 8 }),
    getProjectInvites(project.id),
    searchParams,
  ]);
  const names = memberNameMap(members);
  const activeMembers = members.filter((m) => m.active);

  const received = items.filter((i) => RECEIVED_STATUSES.includes(i.status));
  const toOrder = items.filter((i) => i.status === "to_order");
  const onTheWay = items.filter((i) => PENDING_STATUSES.includes(i.status));
  const testable = received.filter((i) => i.testStatus !== "na");
  const tested = testable.filter((i) => i.testStatus === "passed" || i.testStatus === "failed");
  const faulty = items.filter((i) => i.testStatus === "failed");
  const untested = testable.filter((i) => i.testStatus === "untested");
  const short = items.filter((i) => i.quantityNeeded != null && i.quantityNeeded > i.quantity);
  const unpriced = toOrder.filter((i) => i.unitPrice === 0);
  const mine = items.filter(
    (i) => i.assignedTo === me.id && (!RECEIVED_STATUSES.includes(i.status) || i.testStatus === "untested"),
  );
  const myBalance = finance.balances.find((b) => b.member.id === me.id);
  const owing = finance.balances.filter((b) => b.balance < 0 && b.member.id !== me.id && b.member.active);

  const byCategory = new Map<string, number>();
  for (const i of items) {
    if (!isPurchased(i.status)) continue;
    const key = i.category || "Uncategorized";
    byCategory.set(key, (byCategory.get(key) ?? 0) + itemCost(i));
  }
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const maxCategory = categories[0]?.[1] ?? 1;

  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", hour12: false }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  type Todo = { href: string; text: string; tone: "bad" | "warn" | "info" };
  const todos: Todo[] = [];
  if (faulty.length) todos.push({ href: `${base}/items?test=failed`, tone: "bad", text: `${plural(faulty.length, "part")} marked faulty` });
  if (toOrder.length) todos.push({ href: `${base}/items?status=to_order`, tone: "warn", text: `${plural(toOrder.length, "component")} still to order` });
  if (unpriced.length) todos.push({ href: `${base}/items?status=to_order`, tone: "info", text: `${plural(unpriced.length, "item")} to order without a price estimate` });
  if (untested.length) todos.push({ href: `${base}/items?status=received&test=untested`, tone: "info", text: `${plural(untested.length, "received part")} not tested yet` });
  if (short.length) todos.push({ href: `${base}/items?view=short`, tone: "warn", text: `${plural(short.length, "component")} short of the quantity needed` });
  if (onTheWay.length) todos.push({ href: `${base}/items?status=pending`, tone: "info", text: `${plural(onTheWay.length, "order")} on the way` });
  for (const b of owing) todos.push({ href: `${base}/money`, tone: "warn", text: `${b.member.name} owes ${formatPeso(-b.balance)}` });

  const budgetUsed = project.budget ? Math.min(100, (finance.spent / project.budget) * 100) : 0;
  const budgetPlanned = project.budget ? Math.min(100 - budgetUsed, (finance.planned / project.budget) * 100) : 0;

  const editable = canEdit(me);
  const showGettingStarted = editable && (items.length === 0 || (activeMembers.length === 1 && invites.length === 0));
  const steps = [
    { done: items.length > 0, href: `${base}/items/import`, icon: IconUpload, title: "Import from a spreadsheet", text: "Upload a CSV or Excel file of your components (optional)." },
    { done: items.length > 0, href: `${base}/items/new`, icon: IconBox, title: "Or add components one by one", text: "Name, quantity, price, supplier, status." },
    {
      done: activeMembers.length > 1 || invites.length > 0,
      href: `${base}/team`,
      icon: IconUsers,
      title: "Invite your groupmates",
      text: isAdmin(me) ? "They accept by email and join the cost split." : "Ask a project admin to invite them.",
    },
  ];

  return (
    <div className="space-y-5">
      {sp.new ? <Notice tone="ok">Project created — you&apos;re the admin. Here&apos;s how to get going.</Notice> : null}
      {sp.joined ? <Notice tone="ok">Welcome to {project.name}! You&apos;re now a member.</Notice> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted">{project.title || project.teamName || project.name}</p>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting}, {firstName(me.name)}
          </h1>
        </div>
        {editable ? (
          <Link href={`${base}/items/new`} className="btn btn-primary">
            <IconPlus size={16} /> Add component
          </Link>
        ) : null}
      </div>

      {showGettingStarted ? (
        <Card title="Get started">
          <ul className="divide-y divide-border">
            {steps.map((s) => (
              <li key={s.title}>
                <Link href={s.href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-ok-bg text-ok-fg" : "bg-info-bg text-info-fg"}`}
                  >
                    {s.done ? <IconCheck size={18} /> : <s.icon size={18} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold ${s.done ? "text-muted line-through" : ""}`}>{s.title}</span>
                    <span className="block text-xs text-muted">{s.text}</span>
                  </span>
                  <IconChevronRight size={16} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Total spent"
          value={formatPeso(finance.spent)}
          sub={finance.planned ? `+ ${formatPeso(finance.planned)} est. still to buy` : "Nothing left to price"}
          href={`${base}/money`}
        />
        <Stat
          label="Per member"
          value={formatPeso(Math.round(finance.perMember))}
          sub={finance.sharerCount ? `Equal split, ${finance.sharerCount} ${finance.sharerCount === 1 ? "person" : "ways"}` : "No one shares costs yet"}
          href={`${base}/money`}
        />
        <Stat
          label="Received"
          value={
            <>
              {received.length}
              <span className="text-base font-semibold text-muted"> / {items.length}</span>
            </>
          }
          sub={`${toOrder.length} to order · ${onTheWay.length} on the way`}
          href={`${base}/items?status=received`}
        />
        <Stat
          label="Tested"
          value={
            <>
              {tested.length}
              <span className="text-base font-semibold text-muted"> / {testable.length}</span>
            </>
          }
          sub={faulty.length ? `${faulty.length} faulty` : `${untested.length} waiting to be tested`}
          href={`${base}/items?status=received&test=untested`}
        />
      </div>

      {project.budget ? (
        <Card className="p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-bold">Budget</span>
            <span className="tabular text-muted">
              {formatPeso(finance.spent)} spent + {formatPeso(finance.planned)} planned of {formatPeso(project.budget)}
            </span>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-neutral-bg" role="img" aria-label={`${Math.round(budgetUsed)}% of budget spent`}>
            <div className="bg-primary" style={{ width: `${budgetUsed}%` }} />
            <div className="bg-primary/35" style={{ width: `${budgetPlanned}%` }} />
          </div>
          {finance.spent + finance.planned > project.budget ? (
            <p className="mt-2 text-xs font-semibold text-bad-fg">
              Over budget by {formatPeso(finance.spent + finance.planned - project.budget)} if everything planned is bought.
            </p>
          ) : null}
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-5">
          <Card title="Needs attention">
            {todos.length ? (
              <ul className="divide-y divide-border">
                {todos.map((t, i) => (
                  <li key={i}>
                    <Link href={t.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-surface-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          t.tone === "bad" ? "bg-bad-bg text-bad-fg" : t.tone === "warn" ? "bg-warn-bg text-warn-fg" : "bg-info-bg text-info-fg"
                        }`}
                      >
                        <IconAlert size={15} />
                      </span>
                      <span className="flex-1">{t.text}</span>
                      <IconChevronRight size={16} className="text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>{items.length ? "All caught up — nothing to order, test or collect." : "Add components to see what needs attention."}</Empty>
            )}
          </Card>

          {mine.length ? (
            <Card title="Assigned to you">
              <ul className="divide-y divide-border">
                {mine.map((i) => (
                  <li key={i.id}>
                    <Link href={`${base}/items/${i.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-2">
                      <span className="font-semibold">{i.name}</span>
                      <span className="text-xs text-muted">{i.status === "to_order" ? "Needs ordering" : "Needs testing"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card title="Spending by category">
            {categories.length ? (
              <ul className="space-y-3 p-4">
                {categories.map(([name, total]) => (
                  <li key={name}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span>{name}</span>
                      <span className="tabular font-semibold">{formatPeso(total)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-neutral-bg">
                      <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(2, (total / maxCategory) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No purchases yet.</Empty>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {myBalance && myBalance.share + myBalance.contributed > 0 ? (
            <Link href={`${base}/money`} className="card block p-4 hover:border-primary/40">
              <div className="text-xs font-semibold tracking-wide text-muted uppercase">Your balance</div>
              {myBalance.balance === 0 ? (
                <p className="mt-1 text-lg font-bold text-ok-fg">You&apos;re all settled</p>
              ) : myBalance.balance < 0 ? (
                <p className="mt-1 text-lg font-bold text-warn-fg">You owe {formatPeso(-myBalance.balance)}</p>
              ) : (
                <p className="mt-1 text-lg font-bold text-info-fg">The team owes you {formatPeso(myBalance.balance)}</p>
              )}
              <p className="tabular mt-1 text-xs text-muted">
                Put in {formatPeso(myBalance.contributed)} · share {formatPeso(myBalance.share)}
              </p>
            </Link>
          ) : null}

          <Card
            title="Recent activity"
            action={
              <Link href={`${base}/activity`} className="text-xs font-semibold text-primary">
                View all
              </Link>
            }
          >
            <ActivityFeed entries={activity} names={names} projectId={project.id} />
          </Card>
        </div>
      </div>
    </div>
  );
}
