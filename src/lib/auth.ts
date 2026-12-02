import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/env";
import { createAuthClient, db } from "./supabase/server";
import { toMember, type Member } from "./types";

export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

/** Looks up a team member by email (any status). */
export async function findMemberByEmail(email: string): Promise<Member | null> {
  const { data, error } = await db().from("members").select("*").eq("email", normalizeEmail(email)).maybeSingle();
  if (error) throw new Error(`Database error while looking up member: ${error.message}`);
  return data ? toMember(data) : null;
}

/**
 * Makes sure a Supabase Auth user exists for this email, so sign-in codes go out with the
 * "Magic Link" email template (the one containing the 6-digit code). Safe to call repeatedly.
 */
export async function ensureAuthUser(email: string) {
  const { error } = await db().auth.admin.createUser({ email: normalizeEmail(email), email_confirm: true });
  if (error && !/already|exists|registered/i.test(error.message)) {
    throw new Error(`Could not create login for ${email}: ${error.message}`);
  }
}

/** The signed-in, active team member for this request, or null. Cached per request. */
export const getCurrentMember = cache(async (): Promise<Member | null> => {
  await connection(); // always per-request, never prerendered at build time
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null; // not configured yet → pages show setup help
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";
  if (!email) return null;

  const member = await findMemberByEmail(email);
  if (!member || !member.active) return null;

  const lastSeen = member.lastSeenAt ? new Date(member.lastSeenAt).getTime() : 0;
  if (Date.now() - lastSeen > 5 * 60 * 1000) {
    await db().from("members").update({ last_seen_at: new Date().toISOString() }).eq("id", member.id);
  }
  return member;
});

/** Use at the top of every page and Server Action. Redirects to /login when signed out. */
export async function requireMember(): Promise<Member> {
  const me = await getCurrentMember();
  if (!me) redirect("/login");
  return me;
}

export function canEdit(member: Pick<Member, "role">): boolean {
  return member.role === "admin" || member.role === "member";
}

export function isAdmin(member: Pick<Member, "role">): boolean {
  return member.role === "admin";
}

export const VIEWER_ERROR = "You have view-only access. Ask an admin if you need to make changes.";
export const ADMIN_ERROR = "Only admins can do that.";
