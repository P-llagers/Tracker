import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { formatDate, formatPeso, plural } from "@/lib/format";
import { firstName } from "@/lib/notify";
import { getInvitesForEmail, getMyProjects } from "@/lib/queries";
import { IconChevronRight, IconFolder, IconMail, IconPlus } from "@/components/icons";
import { InviteButtons } from "@/components/invite-buttons";
import { GeneralShell } from "@/components/shell";
import { Badge, Notice } from "@/components/ui";

export const metadata = { title: "Your projects" };

export default async function HomePage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requireUser();
  const [projects, invites, sp] = await Promise.all([getMyProjects(user.id), getInvitesForEmail(user.email), searchParams]);

  return (
    <GeneralShell userName={user.name}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Hi {firstName(user.name)} 👋</p>
          <h1 className="text-2xl font-bold tracking-tight">Your projects</h1>
        </div>
        <Link href="/projects/new" className="btn btn-primary">
          <IconPlus size={16} /> New project
        </Link>
      </div>

      {sp.deleted ? (
        <div className="mb-4">
          <Notice tone="ok">The project was deleted.</Notice>
        </div>
      ) : null}

      {invites.length ? (
        <section className="mb-6 space-y-3" aria-label="Invitations">
          {invites.map((inv) => (
            <div key={inv.id} className="card border-primary/40 p-4">
              <div className="mb-3 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info-bg text-info-fg">
                  <IconMail size={18} />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {inv.inviterName} invited you to <span className="text-primary">{inv.project.name}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {inv.project.title || inv.project.teamName || "Thesis project"} · as {roleLabel(inv.role).toLowerCase()}
                    {inv.splitsCost ? ", sharing costs" : ""} · expires {formatDate(inv.expiresAt)}
                  </p>
                </div>
              </div>
              <InviteButtons inviteId={inv.id} />
            </div>
          ))}
        </section>
      ) : null}

      {projects.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map(({ project, role, memberCount, itemCount, receivedCount, spent }) => (
            <li key={project.id}>
              <Link href={`/p/${project.id}`} className="card flex h-full flex-col p-4 transition-colors hover:border-primary/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold">{project.name}</p>
                    <p className="line-clamp-2 text-sm text-muted">{project.title || project.teamName || "No title yet"}</p>
                  </div>
                  <Badge tone={role === "admin" ? "info" : role === "viewer" ? "neutral" : "teal"}>{roleLabel(role)}</Badge>
                </div>
                <div className="tabular mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span>
                    <b className="text-text">{formatPeso(spent)}</b> spent
                  </span>
                  <span>
                    {receivedCount}/{itemCount} received
                  </span>
                  <span>{plural(memberCount, "member")}</span>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  Open <IconChevronRight size={14} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <IconFolder size={24} />
          </span>
          <h2 className="text-lg font-bold">No projects yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            Create one for your thesis and invite your groupmates — or wait for an invitation from a teammate. You&apos;ll see it
            here and in your email.
          </p>
          <Link href="/projects/new" className="btn btn-primary mt-5">
            <IconPlus size={16} /> Create a project
          </Link>
        </div>
      )}
    </GeneralShell>
  );
}
