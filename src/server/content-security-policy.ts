/** Carries the page's address to server components, which cannot see it otherwise. */
export const PAGE_PATH_HEADER = "x-page-path";

type Options = Readonly<{
  nonce: string;
  /** Where browsers upload files; the only other site a page may contact */
  filesOrigin?: string;
  isDevelopment: boolean;
}>;

/** Only scripts carrying this request's nonce may run, and only this site and the file storage may be contacted. */
export function contentSecurityPolicy({ nonce, filesOrigin = "", isDevelopment }: Options): string {
  const evaluation = isDevelopment ? " 'unsafe-eval'" : ""; // React's development tools need it
  return (
    [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evaluation}`,
      "style-src 'self' 'unsafe-inline'", // Radix menus and dialogs add small inline styles
      "img-src 'self' data:",
      "font-src 'self'",
      `connect-src 'self' ${filesOrigin}`.trim(),
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ") + ";"
  );
}
