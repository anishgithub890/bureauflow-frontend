import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreateOrganizationForm } from "@/features/organizations/create-organization-form";
import { goTo } from "@/lib/go-to";

vi.mock("@/lib/go-to", () => ({ goTo: vi.fn() }));
const send = vi.fn<(request: Request) => Promise<Response>>();
const problem = (status: number, code: string) =>
  Response.json({ status, code, title: "x", trace_id: "trace-1" }, { status });

function setup() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreateOrganizationForm />
    </QueryClientProvider>,
  );
  return {
    user: userEvent.setup(),
    name: screen.getByLabelText("Company name"),
    slug: screen.getByLabelText("Short name"),
    submit: screen.getByRole("button", { name: "Create organization" }),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("CreateOrganizationForm", () => {
  test("suggests a short name, creates the organization and opens it", async () => {
    send.mockResolvedValue(Response.json({ data: { id: "1", name: "Al Noor", slug: "al-noor" } }, { status: 201 }));
    const { user, name, slug, submit } = setup();
    await user.type(name, "Al Noor");
    expect(slug).toHaveValue("al-noor");
    await user.click(submit);

    expect(await send.mock.calls[0]![0].json()).toEqual({ name: "Al Noor", slug: "al-noor" });
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith("/o/al-noor/dashboard"));
  });

  test("keeps a short name the user typed", async () => {
    const { user, name, slug } = setup();
    await user.type(slug, "noor");
    await user.type(name, "Al Noor");
    expect(slug).toHaveValue("noor");
  });

  test("explains invalid input next to the field and sends nothing", async () => {
    const { user, name, slug, submit } = setup();
    await user.click(submit);
    expect(await screen.findByText("Enter your company's name.")).toBeVisible();
    expect(name).toBeInvalid();
    expect(slug).toHaveAccessibleDescription(/lowercase letters/);
    expect(send).not.toHaveBeenCalled();
  });

  test("points to the short name when it is taken", async () => {
    send.mockResolvedValue(problem(409, "duplicate"));
    const { user, name, slug, submit } = setup();
    await user.type(name, "Al Noor");
    await user.click(submit);
    expect(await screen.findByText(/already taken/)).toBeVisible();
    expect(slug).toBeInvalid();
    expect(goTo).not.toHaveBeenCalled();
  });

  test("shows other errors with a reference", async () => {
    send.mockResolvedValue(problem(503, "temporarily_unavailable"));
    const { user, name, submit } = setup();
    await user.type(name, "Al Noor");
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(/not available right now.*trace-1/);
    expect(submit).toBeEnabled();
  });

  test("goes to login when the session has ended", async () => {
    send.mockResolvedValue(problem(401, "unauthenticated"));
    const { user, name, submit } = setup();
    await user.type(name, "Al Noor");
    await user.click(submit);
    await vi.waitFor(() => expect(goTo).toHaveBeenCalledWith("/login?notice=session_ended&returnTo=%2F"));
  });

  test("explains a lost connection", async () => {
    send.mockRejectedValue(new TypeError("failed to fetch"));
    const { user, name, submit } = setup();
    await user.type(name, "Al Noor");
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(/connection/);
  });
});
