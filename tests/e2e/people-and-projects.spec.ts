import { expect, test, type Page } from "@playwright/test";
import { createOrganization, logIn, open, readEmail } from "./support";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Opens a dialog, fills it and sends it. The dialog closes when the change is saved. */
async function fillDialog(page: Page, opener: string, submit: string, fill: () => Promise<void>) {
  const dialog = page.getByRole("dialog");
  await open(button(page, opener), dialog);
  await fill();
  await dialog.getByRole("button", { name: submit }).click();
}

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("invite a colleague, set up a project for them, then remove them @phone", async ({ page, browser }, {
  project,
}) => {
  test.setTimeout(45_000);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const dialog = page.getByRole("dialog");
  await page.goto("/login?returnTo=/onboarding");
  await logIn(page, "chen");
  await page.waitForURL("/onboarding");
  const organizationName = `Browser Test ${project.name} ${Date.now()}`;
  const slug = await createOrganization(page, `people-${project.name}`, organizationName);

  await test.step("invite", async () => {
    await page.goto(`/o/${slug}/members`);
    await expect(page.getByRole("listitem").filter({ hasText: "(you)" })).toContainText("Administrator");
    await fillDialog(page, "Invite person", "Send invitation", async () => {
      await expectNoSidewaysScroll(page);
      await page.getByLabel("Email").fill("bilal@example.test");
      await page.getByRole("checkbox", { name: "Requester" }).check();
    });
    await expect(dialog.getByRole("status")).toContainText("bilal@example.test");
    await button(page, "Done").click();
    const invitations = page.getByRole("listitem").filter({ hasText: /The link works until/ });
    await expect(invitations).toHaveText(/bilal@example\.test.*Requester.*Invited by Chen/);
    await fillDialog(page, "Invite person", "Send invitation", async () => {
      await page.getByLabel("Email").fill("mistake@example.test");
      await page.getByRole("checkbox", { name: "Auditor" }).check();
    });
    await button(page, "Done").click();
    await expect(invitations).toHaveCount(2);
    await open(button(page, "Withdraw invitation of mistake@example.test"), dialog);
    await dialog.getByRole("button", { name: "Withdraw invitation" }).click();
    await expect(invitations).toHaveCount(1);
  });

  const link = (await readEmail(page, "bilal@example.test", organizationName)).match(/http\S+#token=\S+/)![0];
  const colleague = await (await browser.newContext()).newPage();
  await test.step("accept, with a login on the way", async () => {
    await colleague.goto(link);
    await expect(colleague).toHaveURL("/invitations/accept"); // the token is gone from the address
    await colleague.getByRole("link", { name: "Log in to accept" }).click();
    await colleague.getByLabel(/username/i).fill("bilal");
    await colleague.getByRole("textbox", { name: "Password" }).fill(process.env.E2E_USER_PASSWORD!);
    await colleague.getByRole("button", { name: "Log in" }).click();
    await expect(colleague).toHaveURL("/invitations/accept");
    await expect(async () => {
      await button(colleague, "Accept invitation").click({ timeout: 1000 });
      await expect(colleague).toHaveURL(`/o/${slug}/dashboard`, { timeout: 3000 });
    }).toPass();
    await colleague.goto(`/o/${slug}/projects`);
    await expect(colleague.getByText("You are not assigned to a project yet.")).toBeVisible();
    await expect(button(colleague, "Add project")).toHaveCount(0);
  });

  await test.step("project, site, people and category", async () => {
    await page.goto(`/o/${slug}/projects`);
    await fillDialog(page, "Add project", "Add project", async () => {
      await page.getByLabel("Code").fill("tower-1");
      await page.getByLabel("Name", { exact: true }).fill("Marina Tower");
    });
    await page.getByRole("link", { name: "Marina Tower TOWER-1" }).click();
    await fillDialog(page, "Add site", "Add site", async () => {
      await page.getByLabel("Name", { exact: true }).fill("North gate");
      await page.getByLabel("Address").fill("Dubai Marina");
    });
    await expect(page.getByRole("listitem").filter({ hasText: "North gate" })).toContainText("Dubai Marina");
    await fillDialog(page, "Edit North gate", "Save site", async () => {
      await page.getByLabel("Name", { exact: true }).fill("South gate");
      await page.getByRole("checkbox", { name: "Can be used in new requests" }).uncheck();
    });
    await expect(page.getByRole("listitem").filter({ hasText: "South gate" })).toContainText("Not for new requests");
    await fillDialog(page, "Assign people", "Save people", () => page.getByRole("checkbox", { name: /Bilal/ }).check());
    await expect(page.getByRole("listitem").filter({ hasText: "Bilal" })).toBeVisible();
    await open(button(page, "Assign people"), dialog);
    await expect(page.getByRole("checkbox", { name: /Bilal/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /Chen/ })).not.toBeChecked();
    await button(page, "Cancel").click();
    await fillDialog(page, "Rename", "Save name", () => page.getByLabel("Name", { exact: true }).fill("Palm Tower"));
    await expect(page.getByRole("heading", { name: "Palm Tower" })).toBeVisible();
    await fillDialog(page, "Archive", "Archive project", async () => {});
    await expect(page.getByText("TOWER-1, archived")).toBeVisible();
    await fillDialog(page, "Reactivate", "Reactivate project", async () => {});
    await expect(button(page, "Archive")).toBeVisible();
    await expectNoSidewaysScroll(page);

    await page.goto(`/o/${slug}/projects/cost-categories`);
    await fillDialog(page, "Add category", "Add category", () =>
      page.getByLabel("Name", { exact: true }).fill("Scaffolding"),
    );
    await expect(page.getByRole("listitem").filter({ hasText: "Scaffolding" })).toBeVisible();
    await fillDialog(page, "Edit Scaffolding", "Save category", () =>
      page.getByLabel("Name", { exact: true }).fill("Access towers"),
    );
    await expect(page.getByRole("listitem").filter({ hasText: "Access towers" })).toBeVisible();
  });

  await test.step("the colleague sees the project but cannot change it", async () => {
    await colleague.goto(`/o/${slug}/projects`);
    await colleague.getByRole("link", { name: /Palm Tower/ }).click();
    await expect(colleague.getByText("South gate")).toBeVisible();
    await expect(button(colleague, "Add site")).toHaveCount(0);
    for (const name of ["Assign people", "Rename", "Archive", "Edit South gate"]) {
      await expect(button(colleague, name)).toHaveCount(0);
    }
    await colleague.goto(`/o/${slug}/members`);
    await expect(colleague.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  await test.step("change roles, then remove access", async () => {
    await page.goto(`/o/${slug}/members`);
    const row = page.getByRole("listitem").filter({ hasText: "bilal@example.test" });
    await open(row.getByRole("button", { name: /^Change roles/ }), dialog);
    await dialog.getByRole("checkbox", { name: "Receiver" }).check();
    await dialog.getByRole("button", { name: "Save roles" }).click();
    await expect(row).toContainText("Requester, Receiver");
    await expectNoSidewaysScroll(page);
    await open(row.getByRole("button", { name: /^Remove access/ }), dialog);
    await dialog.getByRole("button", { name: "Remove access" }).click();
    await expect(row).toContainText("No access");
    await colleague.goto(`/o/${slug}/projects`);
    await expect(colleague.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
  expect(errors).toEqual([]);
});
