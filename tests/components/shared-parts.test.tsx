import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ActionDialog, ConfirmForm } from "@/components/action-dialog";
import { DataTable } from "@/components/data-table";
import { Details } from "@/components/details";
import { FilterForm } from "@/components/filter-form";
import { LinkList, LinkRow } from "@/components/link-list";
import { ListPages } from "@/components/list";
import { ReasonDialog } from "@/components/reason-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { ApiProblem } from "@/lib/browser-api";
import { renderApp } from "../support/api-calls";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/x",
}));

const problem = (status: number, code: string) =>
  new ApiProblem({ type: "about:blank", title: "x", status, code, trace_id: "t" });

beforeEach(() => vi.clearAllMocks());

describe("retrying a change that must happen once", () => {
  async function pressThreeTimes(confirm: (key: string) => Promise<unknown>) {
    const user = renderApp(
      <ActionDialog trigger={<Button>Issue</Button>} title="Issue?" description="Sure?">
        {() => <ConfirmForm action="Issue order" confirm={confirm} onSaved={() => {}} />}
      </ActionDialog>,
    );
    await user.click(screen.getByRole("button", { name: "Issue" }));
    for (let press = 0; press < 3; press++) {
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Issue order" }));
    }
  }

  test("keeps the key while nobody knows whether it worked", async () => {
    const confirm = vi.fn<(key: string) => Promise<unknown>>().mockRejectedValue(new TypeError("offline"));
    await pressThreeTimes(confirm);
    const keys = confirm.mock.calls.map(([key]) => key);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]!.length).toBeGreaterThanOrEqual(8);
  });

  test("keeps it after a server error, and takes a new one after a clear refusal", async () => {
    const confirm = vi
      .fn<(key: string) => Promise<unknown>>()
      .mockRejectedValueOnce(problem(503, "temporarily_unavailable"))
      .mockRejectedValueOnce(problem(422, "budget_exceeded"))
      .mockResolvedValue({});
    await pressThreeTimes(confirm);
    const [first, second, third] = confirm.mock.calls.map(([key]) => key);
    expect(second).toBe(first);
    expect(third).not.toBe(second);
  });
});

describe("ReasonDialog", () => {
  test("asks for a reason and passes it on", async () => {
    const save = vi.fn(async () => ({}));
    const user = renderApp(
      <ReasonDialog trigger={<Button>Cancel order</Button>} title="Cancel?" description="…" action="Yes" save={save} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel order" }));
    await user.click(screen.getByRole("button", { name: "Yes" }));
    expect(await screen.findByText("Fill this in.")).toBeVisible();
    await user.type(screen.getByLabelText("Reason"), "Wrong size");
    await user.click(screen.getByRole("button", { name: "Yes" }));
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith("Wrong size", expect.any(String)));
  });

  test("can leave the reason open", async () => {
    const save = vi.fn(async () => ({}));
    const user = renderApp(
      <ReasonDialog trigger={<Button>Approve</Button>} title="?" description="…" action="Yes" save={save} isOptional />,
    );
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByLabelText("Comment (optional)")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Yes" }));
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith("", expect.any(String)));
  });
});

test("a table has a name, headings, rows and totals", () => {
  renderApp(
    <DataTable
      caption="Lines"
      columns={[{ label: "Item" }, { label: "Total", isNumber: true }]}
      rows={[{ key: "1", cells: ["Cable", "AED 5.00"] }]}
      footer={[{ label: "Total", value: "AED 5.00" }]}
    />,
  );
  const table = screen.getByRole("table", { name: "Lines" });
  expect(within(table).getByRole("columnheader", { name: "Total" })).toBeVisible();
  expect(within(table).getByRole("cell", { name: "Cable" })).toBeVisible();
  // Totals stay outside the part that scrolls sideways, so that phones always show them.
  expect(within(table).queryByText("AED 5.00", { selector: "dd" })).toBeNull();
  expect(screen.getByText("AED 5.00", { selector: "dd" })).toBeVisible();
});

test("details leave out what is not known", () => {
  renderApp(
    <Details
      items={[
        { label: "Supplier", value: "Gulf Cables" },
        { label: "Site", value: undefined },
        { label: "Notes", value: "" },
      ]}
    />,
  );
  expect(screen.getByRole("term")).toHaveTextContent("Supplier");
});

test("filters start from the address and can be cleared", () => {
  renderApp(
    <FilterForm
      path="/o/acme/invoices"
      search={{ label: "Search", value: "INV" }}
      filters={[{ name: "state", label: "Status", value: "PAID", options: [{ value: "PAID", label: "Paid" }] }]}
    />,
  );
  expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("INV");
  expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue("PAID");
  expect(screen.getByRole("link", { name: "Clear" })).toHaveAttribute("href", "/o/acme/invoices");
});

test("page links keep the filters", () => {
  renderApp(<ListPages path="/p" query={{ q: "a b", state: undefined }} isFirst={false} nextCursor="c" />);
  expect(screen.getByRole("link", { name: "First page" })).toHaveAttribute("href", "/p?q=a+b");
  expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute("href", "/p?q=a+b&cursor=c");
});

test("a row can show a status and an amount", () => {
  renderApp(
    <LinkList>
      <LinkRow
        href="/x"
        title="PO-1"
        description="Gulf Cables"
        status={<StatusBadge label="Issued" tone="active" />}
        amount="AED 1.00"
      />
    </LinkList>,
  );
  expect(screen.getByRole("link", { name: "PO-1 Issued Gulf Cables AED 1.00" })).toBeVisible();
});
