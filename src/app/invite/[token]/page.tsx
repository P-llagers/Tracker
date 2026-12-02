import Link from "next/link";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { roleLabel } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { hashToken } from "@/lib/tokens";
import { toInvite, toProject } from "@/lib/types";
import { ConfigProblem, missingConfig } from "@/components/config-check";
import { IconWaves } from "@/components/icons";
import { InviteButtons } from "@/components/invite-buttons";
import { Notice } from "@/components/ui";

export const metadata = { title: "Invitation" };

/** Public page behind the link in the invite email. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const missing = missingConfig();
  if (missing.length) return <ConfigProblem missing={missing} />;

  const { token } = await params;
  const { data: row } = await db()
    .from("invites")
    .select("*, projects(*), inviter:profiles!invites_invited_by_fkey(name, email)")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  const user = await getCurrentUser();

  let body: React.ReactNode;
  if (!row) {
    body = (
      <Notice tone="warn">
        This invitation link isn&apos;t valid anymore — it may have been re-sent (only the newest link works) or cancelled.
        Ask the project admin to send it again.
      </Notice>
    );
  } else {
    const invite = toInvite(row);
    const project = toProject(Array.isArray(row.projects) ? row.projects[0] : row.projects);
    const inviter = Array.isArray(row.inviter) ? row.inviter[0] : row.inviter;
    const expired = new Date(invite.expiresAt).getTime() < Date.now();
    const here = `/invite/${token}`;

    body = (
      <>
        <div className="mb-5 text-center">
          <p className="text-sm text-muted">{inviter?.name || inviter?.email || "Someone"} invited you to join</p>
          <h1 className="mt-1 text-2xl font-bold">{project.name}</h1>
          {project.title ? <p className="mt-1 text-sm text-muted">{project.title}</p> : null}
          {project.teamName ? <p className="text-sm text-muted">{project.teamName}</p> : null}
          <p className="mt-3 text-sm">
            as <b>{roleLabel(invite.role)}</b>
            {invite.splitsCost ? " · you'll share project costs" : ""}
          </p>
        </div>
        {invite.status === "accepted" ? (
          <div className="space-y-3 text-center">
            <Notice tone="ok">This invitation was accepted.</Notice>
            <Link href={`/p/${project.id}`} className="btn btn-primary">
              Open {project.name}
            </Link>
          </div>
        ) : invite.status !== "pending" ? (
          <Notice tone="warn">This invitation was {invite.status}. Ask the project admin for a new one.</Notice>
        ) : expired ? (
          <Notice tone="warn">This invitation expired on {formatDate(invite.expiresAt)}. Ask the project admin to resend it.</Notice>
        ) : !user ? (
          <div className="space-y-3">
            <p className="text-center text-sm text-muted">
              Sign in with <b>{invite.email}</b> to accept or decline. We&apos;ll email you a one-time code.
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(here)}&email=${encodeURIComponent(invite.email)}`}
              className="btn btn-primary w-full"
            >
              Sign in to respond
            </Link>
          </div>
        ) : user.email !== invite.email ? (
          <Notice tone="warn">
            This invitation is for <b>{invite.email}</b>, but you&apos;re signed in as <b>{user.email}</b>. Sign out (Account →
            Sign out) and sign in with the invited email.
          </Notice>
        ) : (
          <>
            <InviteButtons token={token} full />
            <p className="mt-3 text-center text-xs text-muted">Expires {formatDate(invite.expiresAt)}</p>
          </>
        )}
      </>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex justify-center">
          <Link href="/" className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-fg" aria-label="Thesis Tracker home">
            <IconWaves size={26} />
          </Link>
        </div>
        <div className="card p-6">{body}</div>
      </div>
    </main>
  );
}
