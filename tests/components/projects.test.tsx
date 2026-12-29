import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AssignPeople } from "@/features/projects/assign-people";
import { AddCategory, EditCategory } from "@/features/projects/category-dialogs";
import { AddProject, ArchiveProject, RenameProject } from "@/features/projects/project-dialogs";
import { AddSite, EditSite } from "@/features/projects/site-dialogs";
import { answerWith, answerWithProblem, renderApp, renderAppAgain, send, sentRequest } from "../support/api-calls";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

type User = ReturnType<typeof renderApp>;
const open = (user: User, name: string) => user.click(screen.getByRole("button", { name }));
const submit = (user: User, name: string) =>
  user.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
const retype = async (user: User, label: string, text: string) => {
  await user.clear(screen.getByLabelText(label));
  await user.type(screen.getByLabelText(label), text);
};
const saved = async () => {
  await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  return sentRequest();
};

const project = { id: "p-1", code: "P-01", name: "Tower", status: "ACTIVE" as const, version: 3 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
});

describe("projects", () => {
  test("adds a project and reloads the list", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddProject organizationId="org-1" />);
    await open(user, "Add project");
    await user.type(screen.getByLabelText("Code"), "p-01");
    await user.type(screen.getByLabelText("Name"), "Tower");
    await submit(user, "Add project");
    const body = { code: "P-01", name: "Tower" };
    expect(await saved()).toMatchObject({ call: "POST /projects", organization: "org-1", body });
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

  test("renames a project, based on the version that was shown", async () => {
    answerWith({});
    const user = renderApp(<RenameProject organizationId="org-1" project={project} />);
    await open(user, "Rename");
    await retype(user, "Name", "Marina Tower");
    await submit(user, "Save name");
    const body = { version: 3, name: "Marina Tower" };
    expect(await saved()).toMatchObject({ call: "PATCH /projects/p-1", organization: "org-1", body });
  });

  test.each([
    ["ACTIVE" as const, "Archive", "ARCHIVED"],
    ["ARCHIVED" as const, "Reactivate", "ACTIVE"],
  ])("a project that is %s can be changed with %s", async (status, action, expected) => {
    answerWith({});
    const user = renderApp(<ArchiveProject organizationId="org-1" project={{ ...project, status }} />);
    await open(user, action);
    await submit(user, `${action} project`);
    expect(await saved()).toMatchObject({ call: "PATCH /projects/p-1", body: { version: 3, status: expected } });
  });
});

describe("sites and cost categories", () => {
  const site = { id: "s-1", project_id: "p-1", name: "Gate 1", address: "Marina", is_active: true };

  test("adds a site to its project", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddSite organizationId="org-1" projectId="p-1" />);
    await open(user, "Add site");
    expect(screen.queryByRole("checkbox")).toBeNull();
    await user.type(screen.getByLabelText("Name"), "Gate 1");
    await submit(user, "Add site");
    const body = { project_id: "p-1", name: "Gate 1", address: "" };
    expect(await saved()).toMatchObject({ call: "POST /sites", organization: "org-1", body });
  });

  test("edits a site and switches it off", async () => {
    answerWith({});
    const user = renderApp(<EditSite organizationId="org-1" site={site} />);
    await open(user, "Edit Gate 1");
    await user.clear(screen.getByLabelText(/^Address/));
    await user.click(screen.getByRole("checkbox", { name: "Can be used in new requests" }));
    await submit(user, "Save site");
    const body = { name: "Gate 1", address: "", is_active: false };
    expect(await saved()).toMatchObject({ call: "PATCH /sites/s-1", organization: "org-1", body });
  });

  test("adds a cost category", async () => {
    answerWith({}, 201);
    const user = renderApp(<AddCategory organizationId="org-1" />);
    await open(user, "Add category");
    await submit(user, "Add category");
    expect(await screen.findByText("Enter a name.")).toBeVisible();
    await user.type(screen.getByLabelText("Name"), "Steel");
    await submit(user, "Add category");
    expect(await saved()).toMatchObject({
      call: "POST /cost-categories",
      organization: "org-1",
      body: { name: "Steel" },
    });
  });

  test("edits a cost category and switches it on again", async () => {
    answerWith({});
    const user = renderApp(
      <EditCategory organizationId="org-1" category={{ id: "c-1", name: "Steel", is_active: false }} />,
    );
    await open(user, "Edit Steel");
    await user.click(screen.getByRole("checkbox", { name: "Can be used in new requests" }));
    await submit(user, "Save category");
    const body = { name: "Steel", is_active: true };
    expect(await saved()).toMatchObject({ call: "PATCH /cost-categories/c-1", organization: "org-1", body });
  });
});

describe("AssignPeople", () => {
  const people = [
    { id: "m-1", name: "Bilal", email: "bilal@example.test" },
    { id: "m-2", name: "Dana", email: "dana@example.test" },
  ];
  const assigned = { ...project, members: [{ id: "m-1", display_name: "Bilal" }] };
  const show = () => renderApp(<AssignPeople organizationId="org-1" project={assigned} people={people} />);

  test("starts from the people assigned now and keeps them", async () => {
    answerWith({});
    const user = show();
    await open(user, "Assign people");
    expect(screen.getByRole("checkbox", { name: "Bilal" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Dana" }));
    await submit(user, "Save people");
    const body = { version: 3, member_ids: ["m-1", "m-2"] };
    expect(await saved()).toMatchObject({ call: "PUT /projects/p-1/members", organization: "org-1", body });
  });

  test("can remove everyone", async () => {
    answerWith({});
    const user = show();
    await open(user, "Assign people");
    await user.click(screen.getByRole("checkbox", { name: "Bilal" }));
    await submit(user, "Save people");
    expect(await saved()).toMatchObject({ body: { version: 3, member_ids: [] } });
  });

  test("does not overwrite a change someone else made, even when tried again", async () => {
    answerWithProblem(409, "stale_version");
    const { user, rerender } = renderAppAgain(
      <AssignPeople organizationId="org-1" project={assigned} people={people} />,
    );
    await open(user, "Assign people");
    await submit(user, "Save people");
    expect(await screen.findByRole("alert")).toHaveTextContent(/Someone else changed this/);
    expect(refresh).toHaveBeenCalledOnce(); // so that the next time shows the new data

    rerender(<AssignPeople organizationId="org-1" project={{ ...assigned, version: 4 }} people={people} />);
    send.mockClear();
    await submit(user, "Save people");
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    expect(await sentRequest()).toMatchObject({ body: { version: 3 } });
  });
});
