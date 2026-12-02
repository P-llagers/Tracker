import { deleteContribution } from "@/actions/money";
import { canEdit, isAdmin, requireProject } from "@/lib/auth";
import { projectPath } from "@/lib/paths";
import { formatDate, formatPeso, todayISO } from "@/lib/format";
import { getOverview, memberNameMap } from "@/lib/queries";
import { SubmitButton } from "@/components/form-bits";
import { IconDownload, IconTrash } from "@/components/icons";
import { Avatar, Badge, Card, Empty, PageHeader, Stat } from "@/components/ui";
import { ContributionForm, ReminderButton } from "./money-forms";

export const metadata = { title: "Money" };

export default async function MoneyPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { project, me } = await requireProject((await params).projectId);
  const { members, contributions, finance } = await getOverview(project.id);
  const names = memberNameMap(members);
  const editable = canEdit(me);

  return (
    <>
      <PageHeader
        title="Money"
        subtitle="Equal split of everything bought, minus what each person has put in."
        actions={
          <a href={projectPath(project.id, "/export/contributions")} className="btn btn-secondary">
            <IconDownload size={16} /> CSV
          </a>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total spent" value={formatPeso(finance.spent)} sub={finance.planned ? `+ ${formatPeso(finance.planned)} planned` : undefined} />
        <Stat label="Share per member" value={formatPeso(Math.round(finance.perMember))} sub={`${finance.sharerCount} sharing`} />
        <Stat label="Collected" value={formatPeso(finance.collected)} sub="Put into the common fund" />
        <Stat
          label="Fund balance"
          value={formatPeso(finance.fundBalance)}
          valueClass={finance.fundBalance < 0 ? "text-bad-fg" : ""}
          sub={finance.fundBalance < 0 ? "Fund spent more than it collected" : "Cash left in the common fund"}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card title="Settlement">
            {finance.balances.length ? (
              <ul className="divide-y divide-border">
                {finance.balances.map((b) => (
                  <li key={b.member.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar name={b.member.name} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {b.member.name}
                        {!b.member.active ? <span className="ml-1.5 text-xs font-normal text-muted">(left)</span> : null}
                        {!b.member.splitsCost ? <span className="ml-1.5 text-xs font-normal text-muted">(not in split)</span> : null}
                      </p>
                      <p className="tabular text-xs text-muted">
                        Put in {formatPeso(b.fundIn)}
                        {b.paidDirect ? ` + paid ${formatPeso(b.paidDirect)} directly` : ""} · share {formatPeso(b.share)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {b.balance === 0 ? (
                        <Badge tone="ok">Settled</Badge>
                      ) : b.balance < 0 ? (
                        <Badge tone="warn">Owes {formatPeso(-b.balance)}</Badge>
                      ) : (
                        <Badge tone="info">Gets back {formatPeso(b.balance)}</Badge>
                      )}
                      {editable && b.balance < 0 && b.member.id !== me.id && b.member.active ? <ReminderButton projectId={project.id} memberId={b.member.id} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No one shares costs yet. Turn on “Shares costs” for members on the Team page.</Empty>
            )}
            <p className="border-t border-border px-4 py-3 text-xs text-muted">
              Share = total spent ÷ members sharing (leftover centavos go one each to the earliest members). Items marked
              “paid by” a member count as that member&apos;s contribution. Items still “To order” aren&apos;t counted yet.
            </p>
          </Card>

          <Card title="Ledger">
            {contributions.length ? (
              <ul className="divide-y divide-border">
                {contributions.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-semibold">{names.get(c.memberId) ?? "Unknown"}</span>{" "}
                        {c.kind === "refund" ? <Badge tone="info">Refund</Badge> : null}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {formatDate(c.date)}
                        {c.note ? ` · ${c.note}` : ""}
                        {c.recordedBy ? ` · recorded by ${names.get(c.recordedBy) ?? "?"}` : ""}
                      </p>
                    </div>
                    <span className={`tabular font-bold ${c.kind === "refund" ? "text-info-fg" : "text-ok-fg"}`}>
                      {c.kind === "refund" ? "−" : "+"}
                      {formatPeso(c.amount)}
                    </span>
                    {isAdmin(me) || c.recordedBy === me.id ? (
                      <form action={deleteContribution}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="id" value={c.id} />
                        <SubmitButton className="btn btn-ghost btn-sm p-1.5" pendingText="…" confirm="Delete this entry?">
                          <IconTrash size={15} />
                          <span className="sr-only">Delete</span>
                        </SubmitButton>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No contributions recorded yet.</Empty>
            )}
          </Card>
        </div>

        {editable ? (
          <Card title="Record money" className="h-fit lg:sticky lg:top-20">
            <ContributionForm
              projectId={project.id}
              members={members.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name }))}
              defaultMemberId={me.id}
              today={todayISO()}
            />
          </Card>
        ) : null}
      </div>
    </>
  );
}
