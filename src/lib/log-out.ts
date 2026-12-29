/** Ends the session and returns the login page to show, with the right message. */
export async function logOut(): Promise<string> {
  const response = await fetch("/api/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error(`Logout answered ${response.status}`);
  const { result } = (await response.json()) as { result: "complete" | "local-only" };
  return `/login?notice=${result === "complete" ? "logged_out" : "logged_out_partly"}`;
}
