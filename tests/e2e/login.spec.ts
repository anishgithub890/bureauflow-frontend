import { expect, test, type Locator, type Page } from "@playwright/test";

const password = process.env.E2E_USER_PASSWORD;

async function logIn(page: Page, user: string) {
  if (!password) throw new Error("E2E_USER_PASSWORD is missing; run pnpm setup:env");
  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByLabel(/username/i).fill(user);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
}

async function createOrganization(page: Page, project: string) {
  const slug = `e2e-${project}-${Date.now()}`;
  await page.goto("/onboarding");
  await page.getByLabel("Company name").fill("Browser Test Trading");
  await page.getByLabel("Short name").fill(slug);
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page).toHaveURL(`/o/${slug}/dashboard`);
  return slug;
}

/** Clicks until the target opens: clicks do nothing until React has started on the page. */
async function open(button: Locator, target: Locator) {
  await expect(async () => {
    if (!(await target.isVisible())) await button.click({ timeout: 1000 });
    await expect(target).toBeVisible({ timeout: 1000 });
  }).toPass();
}

async function logOut(page: Page) {
  const item = page.getByRole("menuitem", { name: "Log out" });
  await open(page.getByRole("button", { name: /Demo/ }), item);
  await item.click();
  await expect(page.getByRole("status")).toHaveText("You are logged out.");
}

test("log in, create an organization, see the allowed menu, log out @phone", async ({ page }, { project }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/onboarding");
  await expect(page).toHaveURL("/login?returnTo=%2Fonboarding");
  await logIn(page, "chen");
  await expect(page).toHaveURL("/onboarding");
  const slug = await createOrganization(page, project.name);

  const menu = page.getByRole("navigation", { name: "Main" });
  if (project.name === "phone") await open(page.getByRole("button", { name: "Open menu" }), menu);
  // The first member is an administrator, who may not see requisitions, approvals or budgets.
  await expect(menu.getByRole("link")).toHaveText(["Dashboard", "Projects", "Members", "Approval rules", "Audit log"]);
  await menu.getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  expect(errors).toEqual([]); // also proves the content security policy blocks nothing we need

  await page.goto(`/o/${slug}/budgets`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.goto(`/o/${slug}/dashboard`);
  await logOut(page);
  await page.goto(`/o/${slug}/dashboard`);
  await expect(page).toHaveURL(/\/login\?returnTo=/);
});

test("tokens never reach the browser, and Keycloak asks for the password again after logout", async ({
  page,
  context,
}) => {
  const isOurs = (url: string) => url.startsWith("http://localhost:3000");
  const seen: string[] = [];
  page.on("request", async (request) => {
    seen.push(request.url());
    if (isOurs(request.url())) seen.push(JSON.stringify(await request.allHeaders()));
  });
  page.on("response", async (response) => {
    if (!isOurs(response.url())) return;
    seen.push(JSON.stringify(await response.allHeaders()), await response.text().catch(() => ""));
  });

  await page.goto("/login?returnTo=/organizations");
  await logIn(page, "chen");
  await page.waitForURL(/localhost:3000/);
  const ours = (await context.cookies("http://localhost:3000")).filter(({ name }) => name.startsWith("__Host-bf"));
  expect(ours).toHaveLength(1);
  expect(ours[0]).toMatchObject({ name: "__Host-bf_session", httpOnly: true, secure: true, sameSite: "Lax" });
  expect(ours[0]?.value).toMatch(/^[\w-]{43}$/);
  const storage = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]),
  );
  // Every token Keycloak issues is a JWT, which starts like this.
  expect(seen.length).toBeGreaterThan(5);
  expect([...seen, storage].filter((text) => /eyJ[\w-]{10,}\.eyJ/.test(text))).toEqual([]);

  const session = ours[0]!;
  await createOrganization(page, "logout");
  await logOut(page);
  // Even a stolen copy of the old cookie no longer works.
  await context.addCookies([session]);
  expect((await page.request.get("/api/bff/me")).status()).toBe(401);
  await context.clearCookies({ name: "__Host-bf_session" });

  await page.goto("/login");
  await page.getByRole("link", { name: "Log in" }).click();
  await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
});

test("changes from another origin and unknown API paths are refused", async ({ page }) => {
  await page.goto("/login?returnTo=/organizations");
  await logIn(page, "chen");
  await page.waitForURL(/localhost:3000/);
  const data = { name: "Forged", slug: `forged-${Date.now()}` };
  const forged = await page.request.post("/api/bff/organizations", { data, headers: { origin: "http://evil.test" } });
  expect(forged.status()).toBe(403);
  expect((await page.request.get("/api/bff/../readyz")).status()).toBe(404);
  expect((await page.request.get("/api/bff/me")).status()).toBe(200);
});
