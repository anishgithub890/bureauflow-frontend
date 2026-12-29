import { screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { EditCompanyDetails } from "@/features/company/edit-company-details";
import { AddSupplier, EditSupplier } from "@/features/suppliers/supplier-dialogs";
import { answerWith, renderApp, send } from "../support/api-calls";
import { confirm, press, retype, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const supplier = {
  id: "s-1",
  code: "SUP-1",
  name: "Gulf Cables",
  contact_name: "Omar",
  email: "omar@example.test",
  phone: "",
  address: "",
  tax_number: "",
  payment_terms: "30 days",
  is_active: true,
  version: 2,
  created_at: "2027-01-01T00:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

test("adds a supplier", async () => {
  answerWith({}, 201);
  const user = renderApp(<AddSupplier organizationId="org-1" />);
  await press(user, "Add supplier");
  await user.type(screen.getByLabelText("Code"), "bad code");
  await user.type(screen.getByLabelText("Email (optional)"), "nonsense");
  await confirm(user, "Add supplier");
  expect(await screen.findByText(/letters, numbers/)).toBeVisible();
  expect(screen.getByText("Enter a valid email address.")).toBeVisible();
  expect(screen.getByText("Fill this in.")).toBeVisible();
  await retype(user, "Code", "SUP-1");
  await retype(user, "Name", "Gulf Cables");
  await retype(user, "Email (optional)", "");
  await user.type(screen.getByLabelText("Payment terms (optional)"), "30 days");
  await confirm(user, "Add supplier");
  expect(await savedRequest()).toMatchObject({
    call: "POST /suppliers",
    body: { code: "SUP-1", name: "Gulf Cables", email: "", payment_terms: "30 days" },
  });
});

test("edits a supplier and switches it off, but keeps the code", async () => {
  answerWith({});
  const user = renderApp(<EditSupplier organizationId="org-1" supplier={supplier} />);
  await press(user, "Edit");
  expect(screen.queryByLabelText("Code")).toBeNull();
  await retype(user, "Name", "Gulf Wires");
  await user.click(screen.getByRole("checkbox", { name: "Can be used for new quotations and orders" }));
  await confirm(user, "Save supplier");
  const { call, body } = await savedRequest();
  expect(call).toBe("PATCH /suppliers/s-1");
  expect(body).toMatchObject({ version: 2, name: "Gulf Wires", contact_name: "Omar", is_active: false });
  expect(body).not.toHaveProperty("code");
});

test("edits what is printed on orders", async () => {
  answerWith({});
  const details = { id: "org-1", name: "Acme", slug: "acme", legal_name: "", address: "", tax_number: "", version: 1 };
  const user = renderApp(<EditCompanyDetails details={details} />);
  await press(user, "Edit");
  await user.type(screen.getByLabelText("Legal name (optional)"), "Acme LLC");
  await user.type(screen.getByLabelText("Address (optional)"), "Dubai");
  await user.type(screen.getByLabelText("Tax number (optional)"), "TRN 1");
  await confirm(user, "Save details");
  expect(await savedRequest()).toMatchObject({
    call: "PATCH /organization",
    organization: "org-1",
    body: { version: 1, legal_name: "Acme LLC", address: "Dubai", tax_number: "TRN 1" },
  });
});
