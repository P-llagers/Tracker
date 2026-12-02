import { isAdmin, requireMember } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { getMembers } from "@/lib/queries";
import { Avatar, Badge, Card, PageHeader } from "@/components/ui";
import { AddMemberForm, EditMemberForm } from "./member-forms";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const me = await requireMember();
  const members = await getMembers();
  const admin = isAdmin(me);
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="Team"
        subtitle={admin ? "Add teammates, your adviser (as a viewer), and control who shares costs." : "Everyone with access to the tracker."}
      />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className={`px-4 py-3 ${m.active ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={m.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {m.name} {m.id === me.id ? <span className="text-xs font-normal text-muted">(you)</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted">{m.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={m.role === "admin" ? "info" : m.role === "viewer" ? "neutral" : "teal"}>{roleLabel(m.role)}</Badge>
                    {m.splitsCost ? <Badge tone="ok">Shares costs</Badge> : null}
                    {!m.active ? <Badge tone="bad">Deactivated</Badge> : null}
                  </div>
                </div>
                <p className="mt-1 pl-12 text-xs text-muted">Last seen {timeAgo(m.lastSeenAt, now)}</p>
                {admin ? <EditMemberForm member={m} isSelf={m.id === me.id} /> : null}
              </li>
            ))}
          </ul>
        </Card>

        {admin ? (
          <Card title="Add a member" className="h-fit">
            <AddMemberForm />
          </Card>
        ) : (
          <Card className="h-fit p-4 text-sm text-muted">Only admins can add or change members. Ask an admin if someone is missing.</Card>
        )}
      </div>
    </>
  );
}
