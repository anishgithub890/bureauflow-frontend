/** Refuses to start with missing or unsafe settings instead of failing on the first login. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkSettings } = await import("./server/check-settings");
  checkSettings(process.env);
}
