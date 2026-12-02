import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/env";
import { createAuthClient, db, must } from "./supabase/server";
import { toMember, toProfile, toProject, type Member, type Profile, type Project } from "./types";

export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

/** Only allow redirects to paths on this site (blocks "//evil.com" and full URLs). */
export function safeNext(raw: unknown, fallback = "/"): string {
  const s = typeof raw === "string" ? raw : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}

export async function findProfileByEmail(email: string): Promise<Profile | null> {
  const row = must(
    await db().from("profiles").select("*").eq("email", normalizeEmail(email)).maybeSingle(),
    "looking up account",
  );
  return row ? toProfile(row) : null;
}

/** Returns the profile for this email, creating it if needed. */
export async function upsertProfile(email: string, name = ""): Promise<Profile> {
  const e = normalizeEmail(email);
  const existing = await findProfileByEmail(e);
  if (existing) return existing;
  const { data, error } = await db().from("profiles").insert({ email: e, name: name.trim().slice(0, 80) }).select("*").single();
  if (error) {
    // Lost a race with a parallel request — read the row that won.
    const again = await findProfileByEmail(e);
    if (again) return again;
    throw new Error(`Database error while creating account: ${error.message}`);
  }
  return toProfile(data);
}

/**
 * Makes sure a Supabase Auth user exists for this email, so the sign-in code goes out
 * with the "Magic Link" email template (the one showing the 6-digit code).
 */
export async function ensureAuthUser(email: string) {
  const { error } = await db().auth.admin.createUser({ email: normalizeEmail(email), email_confirm: true });
  if (error && !/already|exists|registered/i.test(error.message)) {
    throw new Error(`Could not create login for ${email}: ${error.message}`);
  }
}

/** The signed-in person for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  await connection(); // always per-request, never prerendered at build time
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null; // not configured yet → pages show setup help
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";
  if (!email) return null;

  const profile = await upsertProfile(email);
  const lastSeen = profile.lastSeenAt ? new Date(profile.lastSeenAt).getTime() : 0;
  if (Date.now() - lastSeen > 5 * 60 * 1000) {
    await db().from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", profile.id);
  }
  return profile;
});

/** Use at the top of every signed-in page. Redirects to /login when signed out. */
export async function requireUser(next?: string): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export type Access = { user: Profile; project: Project; me: Member };

/** The signed-in person's access to a project, or null if they aren't an active member. */
export async function getAccess(rawProjectId: unknown): Promise<Access | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const projectId = Number(rawProjectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return null;

  const [projectRes, memberRes] = await Promise.all([
    db().from("projects").select("*").eq("id", projectId).maybeSingle(),
    db()
      .from("project_members")
      .select("*, profiles(*)")
      .eq("project_id", projectId)
      .eq("profile_id", user.id)
      .maybeSingle(),
  ]);
  const projectRow = must(projectRes, "loading project");
  const memberRow = must(memberRes, "loading membership");
  if (!projectRow || !memberRow) return null;
  const me = toMember(memberRow);
  if (!me.active) return null;
  return { user, project: toProject(projectRow), me };
}

/** For project pages: 404 unless the signed-in person is an active member. */
export const requireProject = cache(async (rawProjectId: string): Promise<Access> => {
  await requireUser();
  const access = await getAccess(rawProjectId);
  if (!access) notFound();
  return access;
});

export function canEdit(member: Pick<Member, "role">): boolean {
  return member.role === "admin" || member.role === "member";
}

export function isAdmin(member: Pick<Member, "role">): boolean {
  return member.role === "admin";
}

export const NO_ACCESS_ERROR = "You're not a member of this project anymore. Reload the page.";
export const VIEWER_ERROR = "You have view-only access. Ask a project admin if you need to make changes.";
export const ADMIN_ERROR = "Only project admins can do that.";

/**
 * For Server Actions: the caller's access to a project at the required level, or an
 * `{ error }` to return to the form. Redirects to /login when signed out.
 */
export async function accessFor(
  rawProjectId: unknown,
  need: "view" | "edit" | "admin" = "view",
): Promise<Access | { error: string }> {
  if (!(await getCurrentUser())) redirect("/login");
  const access = await getAccess(rawProjectId);
  if (!access) return { error: NO_ACCESS_ERROR };
  if (need === "edit" && !canEdit(access.me)) return { error: VIEWER_ERROR };
  if (need === "admin" && !isAdmin(access.me)) return { error: ADMIN_ERROR };
  return access;
}
