"use client";

import { useEffect } from "react";
import { keepInvitationToken } from "./invitation-token";

/** Saves the token of the opened link while the user logs in. Shows nothing. */
export function KeepInvitation() {
  useEffect(keepInvitationToken, []);
  return null;
}
