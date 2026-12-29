import type { NextRequest } from "next/server";
import { forwardToApi } from "@/server/api-proxy";
import { SESSION_COOKIE } from "@/server/cookies";
import { getRuntime } from "@/server/runtime";

function handle(request: NextRequest): Promise<Response> {
  const { auth, config } = getRuntime();
  return forwardToApi(request, {
    apiUrl: config.apiUrl,
    appUrl: config.appUrl,
    getAccessToken: () => auth.getAccessToken(request.cookies.get(SESSION_COOKIE)?.value),
  });
}

export { handle as GET, handle as PATCH, handle as POST, handle as PUT };
