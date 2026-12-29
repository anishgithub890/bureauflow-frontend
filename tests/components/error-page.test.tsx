import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import ErrorPage from "@/app/error";
import { renderApp } from "../support/api-calls";
import { press } from "../support/dialogs";

test.each([
  ["abc123", /could not be loaded/, /Reference: abc123/],
  ["TOO_MANY_REQUESTS", /One moment/, /Wait a minute/],
])("explains %s and offers another try", async (digest, title, text) => {
  const retry = vi.fn();
  const user = renderApp(<ErrorPage error={Object.assign(new Error("x"), { digest })} retry={retry} />);
  expect(screen.getByRole("heading", { name: title })).toBeVisible();
  expect(screen.getByText(text)).toBeVisible();
  await press(user, "Try again");
  expect(retry).toHaveBeenCalled();
});
