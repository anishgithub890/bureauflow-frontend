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

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

type Fill = () => Promise<void>;

/** Opens a dialog, fills it and sends it. */
export async function fillDialog(page: Page, opener: string, submit: string, fill: Fill = async () => {}) {
  const dialog = page.getByRole("dialog");
  await open(button(page, opener), dialog);
  await fill();
  await dialog.getByRole("button", { name: submit, exact: true }).click();
}

/** The same, then waits until the dialog has closed, which means that the change is saved. */
export async function saveDialog(page: Page, opener: string, submit: string, fill?: Fill) {
  await fillDialog(page, opener, submit, fill);
  await expect(page.getByRole("dialog")).toBeHidden();
}

export async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

/** Collects what the browser complains about, for example a blocked request. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

const MINUTE = 60_000;
const GOOD_START = 49_000;

/**
 * The API allows each person 300 requests per clock minute, and a long test is much faster than people.
 * Starting late in a minute spreads its requests over two.
 */
export async function waitForGoodStart(page: Page) {
  await page.waitForTimeout((GOOD_START - (Date.now() % MINUTE) + MINUTE) % MINUTE);
}
