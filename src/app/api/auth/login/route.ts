import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_COOKIE, setSecretCookie } from "@/server/cookies";
import { safeReturnTo } from "@/server/request-safety";
import { getRuntime } from "@/server/runtime";

export async function GET(request: NextRequest): Promise<Response> {
  const { auth, config } = getRuntime();
  try {
    const { loginId, url } = await auth.beginLogin(safeReturnTo(request.nextUrl.searchParams.get("returnTo")));
    const response = NextResponse.redirect(url);
    setSecretCookie(response, LOGIN_COOKIE, loginId);
    return response;
  } catch (error) {
    console.error("login could not start:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.redirect(`${config.appUrl}/login?notice=unavailable`);
  }
}
