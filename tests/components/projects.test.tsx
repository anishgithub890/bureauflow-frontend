import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AddCategory } from "@/features/projects/add-category";
import { AddProject } from "@/features/projects/add-project";
import { AddSite } from "@/features/projects/add-site";
import { AssignPeople } from "@/features/projects/assign-people";
import { answerWith, answerWithProblem, renderApp, send, sentRequest } from "../support/api-calls";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

const open = async (user: ReturnType<typeof renderApp>, name: string) =>
  user.click(screen.getByRole("button", { name }));
const submit = async (user: ReturnType<typeof renderApp>, name: string) => {
  const buttons = screen.getAllByRole("button", { name });
  await user.click(buttons.at(-1)!);
};

describe("projects", () => {
  test("adds a project and reloads the list", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddProject organizationId="org-1" />);
    await open(user, "Add project");
    await user.type(screen.getByLabelText("Code"), "p-01");
    await user.type(screen.getByLabelText("Name"), "Tower");
    await submit(user, "Add project");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).toBeNull();
    const body = { code: "P-01", name: "Tower" };
    expect(await sentRequest()).toEqual({ call: "POST /projects", organization: "org-1", body });
  });

  test("explains a code that is already used", async () => {
    answerWithProblem(409, "duplicate", { detail: "A project with this code already exists." });
    const user = renderApp(<AddProject organizationId="org-1" />);
    await open(user, "Add project");
    await user.type(screen.getByLabelText("Code"), "P-01");
    await user.type(screen.getByLabelText("Name"), "Tower");
    await submit(user, "Add project");
    expect(await screen.findByRole("alert")).toHaveTextContent(/code already exists/);
    expect(screen.getByLabelText("Name")).toHaveValue("Tower");
  });

  test("adds a site to its project", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddSite organizationId="org-1" projectId="p-1" />);
    await open(user, "Add site");
    await user.type(screen.getByLabelText("Name"), "Gate 1");
    await submit(user, "Add site");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    const body = { project_id: "p-1", name: "Gate 1", address: "" };
    expect(await sentRequest()).toEqual({ call: "POST /sites", organization: "org-1", body });
  });

  test("adds a cost category", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddCategory organizationId="org-1" />);
    await open(user, "Add category");
    await submit(user, "Add category");
    expect(await screen.findByText("Enter a name.")).toBeVisible();
    await user.type(screen.getByLabelText("Name"), "Steel");
    await submit(user, "Add category");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(await sentRequest()).toEqual({
      call: "POST /cost-categories",
      organization: "org-1",
      body: { name: "Steel" },
    });
  });
});

describe("AssignPeople", () => {
  const people = [{ id: "m-1", name: "Bilal", email: "bilal@example.test" }];

  test("warns that the choice replaces everyone, then saves it", async () => {
    answerWith({});
    const user = renderApp(<AssignPeople organizationId="org-1" projectId="p-1" people={people} />);
    await open(user, "Assign people");
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/replaces everyone/);
    await user.click(screen.getByRole("checkbox", { name: "Bilal" }));
    await user.click(screen.getByRole("button", { name: "Replace people" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await sentRequest()).toEqual({
      call: "PUT /projects/p-1/members",
      organization: "org-1",
      body: { member_ids: ["m-1"] },
    });
    expect(screen.getByRole("status")).toHaveTextContent("Assigned: Bilal.");
  });

  test("removes everyone only when the user says so", async () => {
    answerWith({});
    const user = renderApp(<AssignPeople organizationId="org-1" projectId="p-1" people={people} />);
    await open(user, "Assign people");
    await user.click(screen.getByRole("button", { name: "Replace people" }));
    expect(await screen.findByText(/Choose at least one person/)).toBeVisible();
    expect(send).not.toHaveBeenCalled();
    await user.click(screen.getByRole("checkbox", { name: "Remove everyone from this project" }));
    await user.click(screen.getByRole("button", { name: "Replace people" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Nobody is assigned now.");
    expect(await sentRequest()).toMatchObject({ body: { member_ids: [] } });
  });
});
