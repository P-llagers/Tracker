import { requireProject } from "@/lib/auth";
import { getMyProjectRefs } from "@/lib/queries";
import { AppHeader, ProjectTabBar } from "@/components/nav";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const { user, project } = await requireProject(projectId);
  const projects = await getMyProjectRefs(user.id);

  return (
    <>
      <AppHeader userName={user.name} project={{ id: project.id, name: project.name }} projects={projects} />
      <main className="pb-safe mx-auto max-w-6xl px-4 pt-5">{children}</main>
      <ProjectTabBar projectId={project.id} />
    </>
  );
}
