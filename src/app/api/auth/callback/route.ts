import { NextResponse, type NextRequest } from "next/server";
import { clearSecretCookie, LOGIN_COOKIE, SESSION_COOKIE, setSecretCookie } from "@/server/cookies";
import { CALLBACK_PATH } from "@/server/oidc";
import { getRuntime } from "@/server/runtime";

/** Keycloak sends the browser here after a login. */
export async function GET(request: NextRequest): Promise<Response> {
  const { auth, config } = getRuntime();
  const finish = (path: string) => {
    const response = NextResponse.redirect(config.appUrl + path);
    clearSecretCookie(response, LOGIN_COOKIE);
    return response;
  };

  try {
    // Behind a proxy the request shows an internal address; Keycloak expects the public one.
    const callback = new URL(config.appUrl + CALLBACK_PATH + request.nextUrl.search);
    const login = await auth.completeLogin(request.cookies.get(LOGIN_COOKIE)?.value, callback);
    if (!login) return finish("/login?notice=login_expired");
    const response = finish(login.returnTo);
    setSecretCookie(response, SESSION_COOKIE, login.sessionId);
    return response;
  } catch (error) {
    console.error("login failed:", error instanceof Error ? error.message : "unknown error");
    return finish("/login?notice=login_failed");
  }
}
