import Link from "next/link";
import { signOut } from "@/actions/auth";
import { isAdmin, requireMember } from "@/lib/auth";
import { emailFromAddress, isEmailConfigured } from "@/lib/email";
import { centavosToInput } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { SubmitButton } from "@/components/form-bits";
import { IconActivity, IconDownload, IconLogout } from "@/components/icons";
import { Card, Notice, PageHeader } from "@/components/ui";
import { ProfileForm, TeamSettingsForm, TestEmailButton } from "./settings-forms";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireMember();
  const settings = await getSettings();
  const emailReady = isEmailConfigured();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" subtitle={`Signed in as ${me.email}`} />

      <Card title="You & your notifications">
        <ProfileForm me={me} />
      </Card>

      <Card title="Email delivery">
        <div className="space-y-3 p-4 text-sm">
          {emailReady ? (
            <Notice tone="ok">Notifications are sent from {emailFromAddress()}.</Notice>
          ) : (
            <Notice tone="warn">
              SMTP isn&apos;t configured on the server, so notification emails are only printed in the server log. Add the
              SMTP_* variables (see README) to send real emails. Sign-in codes are sent by Supabase and are configured
              separately.
            </Notice>
          )}
          <TestEmailButton />
        </div>
      </Card>

      {isAdmin(me) ? (
        <Card title="Team settings">
          <TeamSettingsForm
            defaults={{
              shortName: settings.shortName,
              projectTitle: settings.projectTitle,
              teamName: settings.teamName,
              budget: settings.budget ? centavosToInput(settings.budget) : "",
            }}
          />
        </Card>
      ) : null}

      <Card title="Data">
        <div className="flex flex-wrap gap-2 p-4">
          <a href="/export/items" className="btn btn-secondary">
            <IconDownload size={16} /> Components CSV
          </a>
          <a href="/export/contributions" className="btn btn-secondary">
            <IconDownload size={16} /> Contributions CSV
          </a>
          <Link href="/activity" className="btn btn-secondary md:hidden">
            <IconActivity size={16} /> Activity log
          </Link>
        </div>
        <p className="px-4 pb-4 text-xs text-muted">
          The components CSV opens in Excel / Google Sheets — handy for your bill of materials in Chapter 3.
        </p>
      </Card>

      <form action={signOut}>
        <SubmitButton className="btn btn-secondary w-full sm:w-auto" pendingText="Signing out…">
          <IconLogout size={16} /> Sign out
        </SubmitButton>
      </form>
    </div>
  );
}
