import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertPublicEnv, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Supabase client bound to the visitor's auth cookies. Used ONLY for sign-in / sign-out
 * and to find out who is signed in — never for table access (RLS blocks it anyway).
 */
export async function createAuthClient() {
  assertPublicEnv();
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return jar.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) jar.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. Safe to ignore:
          // src/proxy.ts refreshes the session cookie on every request.
        }
      },
    },
  });
}

let admin: SupabaseClient | undefined;

/**
 * Server-only client using the secret key. Bypasses RLS, so every caller MUST check
 * the signed-in member's role first (see lib/auth.ts).
 */
export function db(): SupabaseClient {
  if (admin) return admin;
  assertPublicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error("SUPABASE_SECRET_KEY is not set. Copy the secret key from Supabase → Project Settings → API Keys.");
  }
  admin = createClient(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return admin;
}

/** Unwraps a Supabase response, throwing a readable error instead of returning it. */
export function must<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new Error(`Database error while ${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}
