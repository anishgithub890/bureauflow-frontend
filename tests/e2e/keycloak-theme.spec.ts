import { expect, test, type Locator, type Page } from "@playwright/test";

// Needs the preview Keycloak: pnpm theme:preview
const LOGIN =
  "http://localhost:8082/realms/preview/protocol/openid-connect/auth?client_id=preview&response_type=code&scope=openid&redirect_uri=http://localhost:3000/login";

/** Colors are compared as painted pixels, because one color can be written in several ways. */
const look = (element: Locator) =>
  element.evaluate((node) => {
    const style = getComputedStyle(node);
    const paint = (color: string) => {
      const context = new OffscreenCanvas(1, 1).getContext("2d")!;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data.join(",");
    };
    const { fontFamily, fontSize, fontWeight, height, borderRadius } = style;
    return {
      background: paint(style.backgroundColor),
      color: paint(style.color),
      ...{ fontFamily, fontSize, fontWeight, height, borderRadius },
    };
  });

/** Waits for the confirmation email and returns the link in it. */
async function readEmailLink(page: Page, address: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const answer = await page.request.get(`http://localhost:8083/view/latest.txt?query=to:${address}`);
    link = (await answer.text()).match(/http:\/\/localhost:8082\S+/)?.[0];
    expect(link).toBeTruthy();
  }).toPass({ timeout: 5000 });
  return link!;
}

const expectNoSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.beforeEach(async ({ page }) => {
  await page.goto(LOGIN);
});

test("the login page looks like the app @phone", async ({ page }) => {
  await expect(page).toHaveTitle("Log in · BureauFlow");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
  await expect(page.getByText("BureauFlow", { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);
  const [button, title, background] = [
    await look(page.getByRole("button", { name: "Log in" })),
    await look(page.getByRole("heading", { level: 1 })),
    await look(page.locator("body")),
  ];

  await page.goto("http://localhost:3000/login");
  expect(button).toEqual(await look(page.getByRole("link", { name: "Log in" })));
  expect(title).toMatchObject({
    fontFamily: expect.stringContaining("Public Sans"),
    fontSize: "30px",
    fontWeight: "600",
  });
  expect(background.background).toBe((await look(page.locator("body"))).background);
});

test("a wrong password is explained beside the field", async ({ page }) => {
  await page.getByLabel("Username or email").fill("nobody");
  await page.getByRole("textbox", { name: "Password" }).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("The username or password is not correct.")).toBeVisible();
  await expect(page.getByLabel("Username or email")).toHaveAttribute("aria-invalid", "true");
});

test("the password can be shown", async ({ page }) => {
  const password = page.getByRole("textbox", { name: "Password" });
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Hide password" })).toBeVisible();
});

test("a visitor registers, confirms the email address and chooses a password @phone", async ({ page }, { project }) => {
  const user = `${project.name}-${Date.now()}`;
  const address = `${user}@example.test`;
  const title = page.getByRole("heading", { level: 1 });
  await page.getByRole("link", { name: "Register" }).click();
  await expect(title).toHaveText("Create your account");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("Username").fill(user);
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("First name").fill("Preview");
  await page.getByLabel("Last name").fill("User");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(title).toHaveText("Confirm your email address");
  await expect(page.getByText(address)).toBeVisible();

  await page.goto(await readEmailLink(page, address));
  await expect(title).toHaveText("Choose a password");
  const password = page.getByRole("textbox", { name: "New password" });
  const confirmation = page.getByRole("textbox", { name: "Confirm password" });
  await password.fill("preview-only-1");
  await confirmation.fill("different");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("The two passwords are not the same.")).toBeVisible();
  await expectNoSidewaysScroll(page);

  await password.fill("preview-only-1");
  await confirmation.fill("preview-only-1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/localhost:3000\/login\?.*code=/);
});

test("other pages are styled too", async ({ page }) => {
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password");
  await page.getByRole("link", { name: "Back to login" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");

  await page.goto(LOGIN.replace("client_id=preview", "client_id=unknown"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Something went wrong");
  expect((await look(page.getByRole("heading", { level: 1 }))).fontFamily).toContain("Public Sans");
});
