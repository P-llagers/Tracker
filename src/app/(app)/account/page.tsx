import { signOut } from "@/actions/auth";
import { requireUser } from "@/lib/auth";
import { emailFromAddress, isEmailConfigured } from "@/lib/email";
import { SubmitButton } from "@/components/form-bits";
import { IconLogout } from "@/components/icons";
import { GeneralShell } from "@/components/shell";
import { Card, Notice } from "@/components/ui";
import { AccountForm, TestEmailButton } from "./account-forms";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <GeneralShell userName={user.name}>
      <div className="mx-auto max-w-2xl space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your account</h1>
          <p className="mt-0.5 text-sm text-muted">Signed in as {user.email}</p>
        </div>

        <Card title="Profile">
          <AccountForm name={user.name} />
        </Card>

        <Card title="Email">
          <div className="space-y-3 p-4 text-sm">
            <p className="text-muted">
              Which emails you get is set per project, in each project&apos;s <b>Settings</b>.
            </p>
            {isEmailConfigured() ? (
              <Notice tone="ok">Notifications are sent from {emailFromAddress()}.</Notice>
            ) : (
              <Notice tone="warn">
                SMTP isn&apos;t configured on the server, so notification emails are only printed in the server log. Add the
                SMTP_* variables (see README).
              </Notice>
            )}
            <TestEmailButton />
          </div>
        </Card>

        <form action={signOut}>
          <SubmitButton className="btn btn-secondary w-full sm:w-auto" pendingText="Signing out…">
            <IconLogout size={16} /> Sign out
          </SubmitButton>
        </form>
      </div>
    </GeneralShell>
  );
}
