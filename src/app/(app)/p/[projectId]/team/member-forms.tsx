"use client";

import { useActionState, useEffect, useRef } from "react";
import { cancelInvite, inviteMember, resendInvite, type InviteState } from "@/actions/invites";
import { updateMember, type MemberState } from "@/actions/members";
import { roleLabel, ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { Invite, Member } from "@/lib/types";
import { FormMessage, SubmitButton, Toggle } from "@/components/form-bits";
import { IconMail } from "@/components/icons";
import { Badge } from "@/components/ui";

export function InviteForm({ projectId }: { projectId: number }) {
  const [state, action] = useActionState<InviteState, FormData>(inviteMember, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state.ok]);

  return (
    <form ref={form} action={action} className="space-y-4 p-4">
      <input type="hidden" name="projectId" value={projectId} />
      <div>
        <label className="label" htmlFor="inv-email">
          Email
        </label>
        <input id="inv-email" name="email" type="email" className="input" placeholder="groupmate@gmail.com" required />
      </div>
      <div>
        <label className="label" htmlFor="inv-name">
          Name <span className="font-normal">(optional)</span>
        </label>
        <input id="inv-name" name="name" className="input" placeholder="So the email can greet them" />
      </div>
      <div>
        <label className="label" htmlFor="inv-role">
          Role
        </label>
        <select id="inv-role" name="role" className="input" defaultValue="member">
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label} — {r.hint}
            </option>
          ))}
        </select>
      </div>
      <Toggle name="splitsCost" label="Shares costs" hint="Joins the equal split once they accept. Turn off for advisers." defaultChecked />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full" pendingText="Sending…">
        <IconMail size={16} /> Send invitation
      </SubmitButton>
      <p className="text-xs text-muted">They get an email with Accept / Decline. The link works for 7 days.</p>
    </form>
  );
}

export function PendingInvite({
  projectId,
  invite,
  canManage,
  expired,
}: {
  projectId: number;
  invite: Invite;
  canManage: boolean;
  expired: boolean;
}) {
  const [state, action] = useActionState<InviteState, FormData>(resendInvite, {});
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{invite.name || invite.email}</p>
          <p className="truncate text-xs text-muted">
            {invite.name ? `${invite.email} · ` : ""}
            {roleLabel(invite.role)}
            {invite.splitsCost ? ", shares costs" : ""} · {expired ? "expired" : `expires ${formatDate(invite.expiresAt)}`}
          </p>
        </div>
        <Badge tone={expired ? "bad" : "warn"}>{expired ? "Expired" : "Pending"}</Badge>
      </div>
      {canManage ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <form action={action}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="inviteId" value={invite.id} />
            <SubmitButton className="btn btn-secondary btn-sm" pendingText="Sending…">
              Resend
            </SubmitButton>
          </form>
          <form action={cancelInvite}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="inviteId" value={invite.id} />
            <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirm={`Cancel the invitation for ${invite.email}?`}>
              Cancel invite
            </SubmitButton>
          </form>
          <FormMessage state={state} />
        </div>
      ) : null}
    </li>
  );
}

export function EditMemberForm({ projectId, member, isSelf }: { projectId: number; member: Member; isSelf: boolean }) {
  const [state, action] = useActionState<MemberState, FormData>(updateMember, {});
  return (
    <details className="mt-2 pl-12">
      <summary className="cursor-pointer text-xs font-semibold text-primary">Edit</summary>
      <form action={action} className="mt-3 space-y-3 rounded-lg border border-border p-3">
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="membershipId" value={member.membershipId} />
        <div>
          <label className="label" htmlFor={`role-${member.membershipId}`}>
            Role in this project
          </label>
          <select id={`role-${member.membershipId}`} name="role" className="input sm:max-w-xs" defaultValue={member.role}>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="divide-y divide-border">
          <Toggle name="splitsCost" label="Shares costs" defaultChecked={member.splitsCost} />
          <Toggle
            name="active"
            label="Active member"
            hint={
              isSelf
                ? "To leave, use Settings → Leave project."
                : "Turn off to remove them from the project. Their payments and history stay; invite them again to bring them back."
            }
            defaultChecked={member.active}
            disabled={isSelf}
          />
        </div>
        <FormMessage state={state} />
        <SubmitButton className="btn btn-primary btn-sm">Save</SubmitButton>
      </form>
    </details>
  );
}
