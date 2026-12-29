import "server-only";
import type { NextResponse } from "next/server";
import { LOGIN_SECONDS } from "./auth";
import { MAX_SESSION_SECONDS } from "./session-store";

// The __Host- prefix makes browsers refuse the cookie unless it is Secure and set by this exact host.
export const SESSION_COOKIE = "__Host-bf_session";
export const LOGIN_COOKIE = "__Host-bf_login";

const LIFETIME_SECONDS = { [SESSION_COOKIE]: MAX_SESSION_SECONDS, [LOGIN_COOKIE]: LOGIN_SECONDS };

// Lax, not Strict: the browser must send these cookies when it returns from Keycloak.
const OPTIONS = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

type CookieName = typeof SESSION_COOKIE | typeof LOGIN_COOKIE;

export function setSecretCookie(response: NextResponse, name: CookieName, value: string): void {
  response.cookies.set(name, value, { ...OPTIONS, maxAge: LIFETIME_SECONDS[name] });
}

export function clearSecretCookie(response: NextResponse, name: CookieName): void {
  response.cookies.set(name, "", { ...OPTIONS, maxAge: 0 });
}
