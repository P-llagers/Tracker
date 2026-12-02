"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  IconActivity,
  IconBox,
  IconChevronDown,
  IconHome,
  IconPlus,
  IconSettings,
  IconUsers,
  IconWallet,
  IconWaves,
} from "./icons";

type ProjectRef = { id: number; name: string };

function projectLinks(id: number) {
  const base = `/p/${id}`;
  return [
    { href: base, label: "Overview", short: "Home", icon: IconHome, exact: true },
    { href: `${base}/items`, label: "Components", short: "Parts", icon: IconBox },
    { href: `${base}/money`, label: "Money", short: "Money", icon: IconWallet },
    { href: `${base}/team`, label: "Team", short: "Team", icon: IconUsers },
    { href: `${base}/activity`, label: "Activity", short: "Activity", icon: IconActivity },
    { href: `${base}/settings`, label: "Settings", short: "Settings", icon: IconSettings },
  ];
}

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

export function AppHeader({
  userName,
  project,
  projects = [],
}: {
  userName: string;
  project?: ProjectRef;
  projects?: ProjectRef[];
}) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-bold text-primary" aria-label="All projects">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-fg">
            <IconWaves size={18} />
          </span>
          {!project ? <span>Thesis Tracker</span> : null}
        </Link>

        {project ? (
          <details ref={menu} className="relative min-w-0">
            <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-1.5 font-bold hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              <span className="truncate">{project.name}</span>
              <IconChevronDown size={16} className="shrink-0 text-muted" />
            </summary>
            <div className="card absolute left-0 mt-1 w-64 overflow-hidden p-1 shadow-lg">
              <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">Switch project</p>
              {projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/p/${p.id}`}
                  onClick={close}
                  className={`block truncate rounded-md px-3 py-2 text-sm hover:bg-surface-2 ${p.id === project.id ? "font-bold" : ""}`}
                >
                  {p.name}
                </Link>
              ))}
              <div className="my-1 border-t border-border" />
              <Link href="/" onClick={close} className="block rounded-md px-3 py-2 text-sm hover:bg-surface-2">
                All projects & invites
              </Link>
              <Link href="/projects/new" onClick={close} className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-primary hover:bg-surface-2">
                <IconPlus size={14} /> New project
              </Link>
            </div>
          </details>
        ) : null}

        {project ? (
          <nav className="hidden flex-1 items-center gap-0.5 md:flex" aria-label="Project">
            {projectLinks(project.id).map((l) => {
              const active = isActive(pathname, l.href, l.exact);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors ${
                    active ? "bg-surface-2 text-text" : "text-muted hover:text-text"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
        ) : (
          <div className="flex-1" />
        )}

        <Link
          href="/account"
          className="ml-auto max-w-40 shrink-0 truncate rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-surface-2 hover:text-text"
        >
          {userName || "Account"}
        </Link>
      </div>
    </header>
  );
}

/** Bottom tab bar on phones (Activity is reachable from Overview and Settings). */
export function ProjectTabBar({ projectId }: { projectId: number }) {
  const pathname = usePathname();
  const tabs = projectLinks(projectId).filter((l) => l.short !== "Activity");
  return (
    <nav
      aria-label="Project"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="grid grid-cols-5">
        {tabs.map(({ href, short, icon: Icon, exact }) => {
          const active = isActive(pathname, href, exact);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? "text-primary" : "text-muted"}`}
            >
              <Icon size={22} />
              {short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Pulls fresh data when you come back to the tab, so teammates' changes show up. */
export function RefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - last > 30_000) {
        last = Date.now();
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);
  return null;
}
