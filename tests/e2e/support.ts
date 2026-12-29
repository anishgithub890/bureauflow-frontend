import { expect, type Locator, type Page } from "@playwright/test";

const password = process.env.E2E_USER_PASSWORD;

export async function logIn(page: Page, user: string) {
  if (!password) throw new Error("E2E_USER_PASSWORD is missing; run pnpm setup:env");
  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByLabel(/username/i).fill(user);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
}

export async function createOrganization(page: Page, project: string, name = "Browser Test Trading") {
  const slug = `e2e-${project}-${Date.now()}`;
  await page.goto("/onboarding");
  await page.getByLabel("Company name").fill(name);
  await page.getByLabel("Short name").fill(slug);
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page).toHaveURL(`/o/${slug}/dashboard`);
  return slug;
}

/** Clicks until the target opens: clicks do nothing until React has started on the page. */
export async function open(button: Locator, target: Locator) {
  await expect(async () => {
    if (!(await target.isVisible())) await button.click({ timeout: 1000 });
    await expect(target).toBeVisible({ timeout: 1000 });
  }).toPass();
}

export async function logOut(page: Page) {
  const item = page.getByRole("menuitem", { name: "Log out" });
  await open(page.getByRole("button", { name: /Demo/ }), item);
  await item.click();
  await expect(page.getByRole("status")).toHaveText("You are logged out.");
}

/** Newest email to this address that contains the text. Reads the backend's local test mailbox. */
export async function readEmail(page: Page, address: string, containing: string): Promise<string> {
  let text = "";
  await expect(async () => {
    const query = encodeURIComponent(`to:${address} "${containing}"`);
    text = await (await page.request.get(`http://localhost:8025/view/latest.txt?query=${query}`)).text();
    expect(text).toContain(containing);
  }).toPass({ timeout: 5000 });
  return text;
}
