import "server-only";
import { createHash, randomBytes } from "node:crypto";

const ID_BYTES = 32;
const ID_PATTERN = /^[\w-]{43}$/;

/** A random 256-bit ID, safe in a cookie. */
export function createSecretId(): string {
  return randomBytes(ID_BYTES).toString("base64url");
}

/**
 * The storage key for an ID, or null if it cannot be one. Only a hash is stored, so someone
 * who can read the store's keys cannot use them as cookies.
 */
export function storageKey(prefix: string, id: string | undefined): string | null {
  if (!id || !ID_PATTERN.test(id)) return null;
  return `${prefix}:${createHash("sha256").update(id).digest("base64url")}`;
}
