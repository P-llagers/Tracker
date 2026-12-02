"use client";

import { useActionState } from "react";
import { respondToInvite, type InviteState } from "@/actions/invites";
import { FormMessage, SubmitButton } from "./form-bits";

/** Accept / Decline for an invite — identified by the link token or (on the home page) its id. */
export function InviteButtons({ token, inviteId, full }: { token?: string; inviteId?: number; full?: boolean }) {
  const [state, action] = useActionState<InviteState, FormData>(respondToInvite, {});
  return (
    <form action={action} className="space-y-2">
      {token ? <input type="hidden" name="token" value={token} /> : null}
      {inviteId ? <input type="hidden" name="inviteId" value={inviteId} /> : null}
      <div className={`flex gap-2 ${full ? "flex-col sm:flex-row" : ""}`}>
        <SubmitButton name="decision" value="accept" className={`btn btn-primary ${full ? "flex-1" : ""}`} pendingText="Joining…">
          Accept & join
        </SubmitButton>
        <SubmitButton
          name="decision"
          value="decline"
          className={`btn btn-secondary ${full ? "flex-1" : ""}`}
          pendingText="…"
          confirm="Decline this invitation?"
        >
          Decline
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
