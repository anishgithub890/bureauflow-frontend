import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { LoginNotice } from "@/features/login/login-notice";

test.each([
  ["logged_out", "status"],
  ["logged_out_partly", "alert"],
  ["session_ended", "alert"],
])("announces %s as %s", (code, role) => {
  render(<LoginNotice code={code} />);
  expect(screen.getByRole(role)).not.toBeEmptyDOMElement();
});

test.each([undefined, "", "constructor", "<b>x</b>"])("shows nothing for %j", (code) => {
  const { container } = render(<LoginNotice code={code} />);
  expect(container).toBeEmptyDOMElement();
});
