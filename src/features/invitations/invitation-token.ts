const KEY = "bureauflow.invitation";

export const ACCEPT_PATH = "/invitations/accept";

/**
 * Moves the token from the address (#token=…) into this browser tab's storage. There it survives
 * the trip to the login page, and it no longer shows in the address bar or the history.
 */
export function keepInvitationToken(): void {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
  if (!token) return;
  sessionStorage.setItem(KEY, token);
  window.history.replaceState(window.history.state, "", window.location.pathname);
}

export const readInvitationToken = (): string | null => sessionStorage.getItem(KEY);

export const forgetInvitationToken = (): void => sessionStorage.removeItem(KEY);
