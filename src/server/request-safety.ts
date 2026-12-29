import "server-only";

const HOME = "/";
const MAX_PATH_LENGTH = 2000;
const PLACEHOLDER_ORIGIN = "http://app.invalid";

/** Returns the path if it is a page of this app, otherwise the home page. Stops open redirects. */
export function safeReturnTo(path: string | null | undefined): string {
  if (!path?.startsWith("/") || path.length > MAX_PATH_LENGTH) return HOME;
  if (!URL.canParse(path, PLACEHOLDER_ORIGIN)) return HOME;
  // Parse it the way a browser does: that also catches //host, /\host and /<tab>/host.
  const url = new URL(path, PLACEHOLDER_ORIGIN);
  if (url.origin !== PLACEHOLDER_ORIGIN || url.pathname.startsWith("//")) return HOME;
  if (url.pathname.startsWith("/api/")) return HOME;
  return url.pathname + url.search;
}

/** CSRF protection: a change must come from a page of this app. Browsers always send Origin with it. */
export function isTrustedMutation(request: Request, appUrl: string): boolean {
  return request.headers.get("origin") === appUrl;
}
