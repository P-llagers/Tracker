import { isAdmin, requireProject } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { formatDate, timeAgo } from "@/lib/format";
import { getMembers, getProjectInvites } from "@/lib/queries";
import { Avatar, Badge, Card, PageHeader } from "@/components/ui";
import { EditMemberForm, InviteForm, PendingInvite } from "./member-forms";

export const metadata = { title: "Team" };

export default async function TeamPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { project, me } = await requireProject((await params).projectId);
  const [members, invites] = await Promise.all([getMembers(project.id), getProjectInvites(project.id)]);
  const admin = isAdmin(me);
  const now = Date.now();
  const active = members.filter((m) => m.active);
  const former = members.filter((m) => !m.active);

  return (
    <>
      <PageHeader
        title="Team"
        subtitle={
          admin
            ? "Invite groupmates or your adviser (as a viewer). People join the cost split only after they accept."
            : "Everyone with access to this project."
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card title={`Members (${active.length})`}>
            <ul className="divide-y divide-border">
              {[...active, ...former].map((m) => (
                <li key={m.membershipId} className={`px-4 py-3 ${m.active ? "" : "opacity-60"}`}>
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
                      {!m.active ? <Badge tone="bad">Left</Badge> : null}
                    </div>
                  </div>
                  <p className="mt-1 pl-12 text-xs text-muted">
                    Joined {formatDate(m.joinedAt)} · last seen {timeAgo(m.lastSeenAt, now)}
                  </p>
                  {admin ? <EditMemberForm projectId={project.id} member={m} isSelf={m.id === me.id} /> : null}
                </li>
              ))}
            </ul>
          </Card>

          {invites.length ? (
            <Card title={`Pending invitations (${invites.length})`}>
              <ul className="divide-y divide-border">
                {invites.map((inv) => (
                  <PendingInvite key={inv.id} projectId={project.id} invite={inv} canManage={admin} expired={new Date(inv.expiresAt).getTime() < now} />
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        {admin ? (
          <Card title="Invite someone" className="h-fit">
            <InviteForm projectId={project.id} />
          </Card>
        ) : (
          <Card className="h-fit p-4 text-sm text-muted">Only project admins can invite or change members.</Card>
        )}
      </div>
    </>
  );
}
