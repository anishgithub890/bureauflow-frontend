import { NextResponse, type NextRequest } from "next/server";
import { clearSecretCookie, SESSION_COOKIE } from "@/server/cookies";
import { problem } from "@/server/problem";
import { isTrustedMutation } from "@/server/request-safety";
import { getRuntime } from "@/server/runtime";

export async function POST(request: NextRequest): Promise<Response> {
  const { auth, config } = getRuntime();
  if (!isTrustedMutation(request, config.appUrl)) {
    return problem(403, "untrusted_origin", "This request did not come from BureauFlow");
  }
  try {
    const result = await auth.logout(request.cookies.get(SESSION_COOKIE)?.value);
    const response = NextResponse.json({ result });
    clearSecretCookie(response, SESSION_COOKIE);
    return response;
  } catch (error) {
    console.error("logout failed:", error instanceof Error ? error.message : "unknown error");
    return problem(503, "temporarily_unavailable", "Logout is not available right now");
  }
}
