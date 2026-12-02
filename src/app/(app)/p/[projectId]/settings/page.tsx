import Link from "next/link";
import { isAdmin, requireProject } from "@/lib/auth";
import { centavosToInput } from "@/lib/format";
import { projectPath } from "@/lib/paths";
import { IconActivity, IconDownload } from "@/components/icons";
import { Card, PageHeader } from "@/components/ui";
import { DeleteProjectForm, LeaveProjectForm, MyNotificationsForm, ProjectSettingsForm } from "./settings-forms";

export const metadata = { title: "Project settings" };

export default async function SettingsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { project, me } = await requireProject((await params).projectId);
  const admin = isAdmin(me);
  const base = projectPath(project.id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Settings"
        subtitle={
          <>
            {project.name} · you&apos;re {me.role === "admin" ? "an admin" : `a ${me.role}`}. Your name and sign-out are in{" "}
            <Link href="/account" className="font-semibold text-primary">
              Account
            </Link>
            .
          </>
        }
      />

      <Card title="Your emails from this project">
        <MyNotificationsForm projectId={project.id} me={me} />
      </Card>

      {admin ? (
        <Card title="Project details">
          <ProjectSettingsForm
            projectId={project.id}
            defaults={{
              name: project.name,
              title: project.title,
              teamName: project.teamName,
              budget: project.budget ? centavosToInput(project.budget) : "",
            }}
          />
        </Card>
      ) : null}

      <Card title="Data">
        <div className="flex flex-wrap gap-2 p-4">
          <a href={`${base}/export/items`} className="btn btn-secondary">
            <IconDownload size={16} /> Components CSV
          </a>
          <a href={`${base}/export/contributions`} className="btn btn-secondary">
            <IconDownload size={16} /> Contributions CSV
          </a>
          <Link href={`${base}/activity`} className="btn btn-secondary md:hidden">
            <IconActivity size={16} /> Activity log
          </Link>
        </div>
        <p className="px-4 pb-4 text-xs text-muted">
          CSVs open in Excel or Google Sheets — handy for the bill of materials in your paper.
        </p>
      </Card>

      <Card title="Leave or delete">
        <div className="space-y-5 p-4">
          <LeaveProjectForm projectId={project.id} />
          {admin ? <DeleteProjectForm projectId={project.id} projectName={project.name} /> : null}
        </div>
      </Card>
    </div>
  );
}
