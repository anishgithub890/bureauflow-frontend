import { screen, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import { sentRequest, type renderApp } from "./api-calls";

type User = ReturnType<typeof renderApp>;

export const press = (user: User, name: string) => user.click(screen.getByRole("button", { name }));

/** Presses a button inside the open dialog. */
export const confirm = (user: User, name: string) =>
  user.click(within(screen.getByRole("dialog")).getByRole("button", { name }));

export async function retype(user: User, label: string | RegExp, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (text) await user.type(field, text);
}

/** Waits until the dialog has closed, then returns what was sent. */
export async function savedRequest() {
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  return sentRequest();
}
