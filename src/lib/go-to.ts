/** Leaves the current page with a full load, so nothing of the old session or organization stays in memory. */
export function goTo(path: string): void {
  window.location.assign(path);
}
