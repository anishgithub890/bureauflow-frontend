import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CancelRequisition, SubmitRequisition } from "@/features/requisitions/requisition-actions";
import { RequisitionForm } from "@/features/requisitions/requisition-form";
import type { Schema } from "@/lib/api-types";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";
import { confirm, press, retype, savedRequest } from "../support/dialogs";

const router = { refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const choices = {
  projects: [
    { value: "p-1", label: "Tower" },
    { value: "p-2", label: "Villa" },
  ],
  categories: [{ value: "c-1", label: "Electrical" }],
};
const site = { id: "s-1", project_id: "p-1", name: "North gate", is_active: true };

/** Answers the question for sites, and everything else with a saved document. */
const answerAll = () =>
  send.mockImplementation(async (request) =>
    Response.json({
      data: request.url.includes("/sites") ? [site, { ...site, id: "s-2", is_active: false }] : { id: "r-1" },
    }),
  );

const savedChange = async () => {
  const changes = send.mock.calls.map(([request]) => request).filter(({ method }) => method !== "GET");
  expect(changes).toHaveLength(1);
  const [request] = changes;
  return { call: `${request!.method} ${new URL(request!.url).pathname}`, body: await request!.clone().json() };
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("RequisitionForm", () => {
  const show = (requisition?: Schema<"Requisition">) =>
    renderApp(
      <RequisitionForm organizationId="org-1" path="/o/a/requisitions" {...choices} requisition={requisition} />,
    );

  test("saves a draft with several lines", async () => {
    answerAll();
    const user = show();
    await user.selectOptions(screen.getByLabelText("Project"), "Tower");
    await user.selectOptions(await screen.findByLabelText("Site (optional)"), "North gate");
    await user.selectOptions(screen.getByLabelText("Cost category"), "Electrical");
    await user.type(screen.getByLabelText("Needed by"), "2027-02-01");
    await user.type(screen.getByLabelText("Why is it needed?"), "Wiring of floor 3");
    const first = within(screen.getByRole("group", { name: "Line 1" }));
    await user.type(first.getByLabelText("Description"), "Cable");
    await user.type(first.getByLabelText("Quantity"), "100");
    await user.type(first.getByLabelText("Unit"), "m");
    await user.type(first.getByLabelText("Unit price (AED)"), "50");
    expect(await first.findByText("AED 5,250.00")).toBeVisible();
    await press(user, "Add line");
    const second = within(screen.getByRole("group", { name: "Line 2" }));
    await user.type(second.getByLabelText("Description"), "Switch");
    await user.type(second.getByLabelText("Quantity"), "2");
    await user.type(second.getByLabelText("Unit"), "pcs");
    await user.type(second.getByLabelText("Unit price (AED)"), "10");
    await user.clear(second.getByLabelText("VAT (%)"));
    await user.type(second.getByLabelText("VAT (%)"), "0");
    expect(await screen.findByText("AED 5,270.00")).toBeVisible();
    await press(user, "Save draft");

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/o/a/requisitions/r-1"));
    expect(await savedChange()).toEqual({
      call: "POST /api/bff/requisitions",
      body: {
        project_id: "p-1",
        site_id: "s-1",
        cost_category_id: "c-1",
        required_date: "2027-02-01",
        justification: "Wiring of floor 3",
        lines: [
          { description: "Cable", quantity: "100", unit: "m", unit_price_minor: 5000, tax_rate_bps: 500 },
          { description: "Switch", quantity: "2", unit: "pcs", unit_price_minor: 1000, tax_rate_bps: 0 },
        ],
      },
    });
  });

  test("names every field that is missing", async () => {
    const user = show();
    await press(user, "Save draft");
    expect(await screen.findAllByText("Choose one.")).toHaveLength(2);
    expect(screen.getByText("Choose a date.")).toBeVisible();
    expect(screen.getAllByText("Fill this in.")).toHaveLength(3);
    expect(send).not.toHaveBeenCalled();
  });

  test("edits a draft, removes its site and a line", async () => {
    answerAll();
    const line = { quantity: "1.000", unit: "pcs", unit_price_minor: 1000, tax_rate_bps: 500 };
    const user = show({
      id: "r-1",
      version: 4,
      project_id: "p-1",
      site_id: "s-1",
      cost_category_id: "c-1",
      required_date: "2027-02-01",
      justification: "Old",
      lines: [
        { ...line, description: "A" },
        { ...line, description: "B" },
      ],
    } as Schema<"Requisition">);
    expect(await screen.findByRole("option", { name: "North gate", selected: true })).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Site (optional)"), "");
    await retype(user, "Why is it needed?", "New");
    await press(user, "Remove line 1");
    expect(screen.queryByRole("button", { name: /^Remove line/ })).toBeNull(); // one line must stay
    await press(user, "Save draft");
    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(await savedChange()).toMatchObject({
      call: "PATCH /api/bff/requisitions/r-1",
      body: { version: 4, site_id: null, justification: "New", lines: [{ description: "B", quantity: "1" }] },
    });
  });

  test("another project starts without a site", async () => {
    answerAll();
    const user = show();
    await user.selectOptions(screen.getByLabelText("Project"), "Tower");
    await user.selectOptions(await screen.findByLabelText("Site (optional)"), "North gate");
    await user.selectOptions(screen.getByLabelText("Project"), "Villa");
    await vi.waitFor(() => expect(screen.getByLabelText("Site (optional)")).toHaveValue(""));
  });
});

describe("a saved requisition", () => {
  test("is submitted with the version on screen", async () => {
    answerWith({});
    const user = renderApp(<SubmitRequisition organizationId="org-1" requisition={{ id: "r-1", version: 3 }} />);
    await press(user, "Submit for approval");
    await confirm(user, "Submit for approval");
    expect(await savedRequest()).toMatchObject({
      call: "POST /requisitions/r-1/submit",
      isOnce: true,
      body: { version: 3 },
    });
  });

  test("explains that the budget is too small", async () => {
    const detail = "This request exceeds the available budget by AED 3,000.00.";
    answerWithProblem(422, "budget_exceeded", { detail, shortfall_minor: 300000 });
    const user = renderApp(<SubmitRequisition organizationId="org-1" requisition={{ id: "r-1", version: 3 }} />);
    await press(user, "Submit for approval");
    await confirm(user, "Submit for approval");
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  });

  test("is cancelled with a reason", async () => {
    answerWith({});
    const user = renderApp(<CancelRequisition organizationId="org-1" id="r-1" />);
    await press(user, "Cancel request");
    await user.type(screen.getByLabelText("Reason"), "Not needed");
    await confirm(user, "Cancel request");
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    expect(await sentRequest()).toMatchObject({
      call: "POST /requisitions/r-1/cancel",
      isOnce: true,
      body: { reason: "Not needed" },
    });
  });
});
