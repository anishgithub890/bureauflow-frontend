import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, PAGE_PATH_HEADER } from "@/server/content-security-policy";

/** Runs before every page. It only sets headers; access is checked where data is read. */
export function proxy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy({
    nonce,
    filesOrigin: process.env.FILES_ORIGIN, // checked when the server starts, see instrumentation.ts
    isDevelopment: process.env.NODE_ENV === "development",
  });
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy); // Next.js reads the nonce from here
  headers.set(PAGE_PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

export const config = { matcher: "/((?!api/|_next/static|_next/image|icon.svg).*)" };
