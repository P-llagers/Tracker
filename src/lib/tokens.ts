import "server-only";
import crypto from "node:crypto";

/** A random, URL-safe secret for invite links. Only its hash is stored. */
export function newToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
