import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  button,
  createOrganization,
  expectNoSidewaysScroll,
  fillDialog,
  saveDialog,
  logIn,
  open,
  readEmail,
  waitForGoodStart,
  watchErrors,
} from "./support";

type Colleague = Readonly<{ user: string; name: string; roles: readonly string[] }>;

const bilal: Colleague = {
  user: "bilal",
  name: "Bilal",
  roles: ["Requester", "Project manager", "Procurement officer", "Payment recorder"],
};
const amira: Colleague = { user: "amira", name: "Amira", roles: ["Finance approver", "Receiver"] };

test.use({ actionTimeout: 10_000 });

const dayFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function invite(admin: Page, browser: Browser, organization: string, { user, roles }: Colleague) {
  const email = `${user}@example.test`;
  await fillDialog(admin, "Invite person", "Send invitation", async () => {
    await admin.getByLabel("Email").fill(email);
    for (const role of roles) await admin.getByRole("checkbox", { name: role, exact: true }).check();
  });
  await button(admin, "Done").click();
  const link = (await readEmail(admin, email, organization)).match(/http\S+#token=\S+/)![0];
  const page = await (await browser.newContext()).newPage();
  await page.goto(link);
  await logInFrom(page, user);
  await expect(async () => {
    await button(page, "Accept invitation").click({ timeout: 1000 });
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 3000 });
  }).toPass();
  return page;
}

async function logInFrom(page: Page, user: string) {
  await page.getByRole("link", { name: "Log in to accept" }).click();
  await page.getByLabel(/username/i).fill(user);
  await page.getByRole("textbox", { name: "Password" }).fill(process.env.E2E_USER_PASSWORD!);
  await page.getByRole("button", { name: "Log in" }).click();
}

const status = (page: Page, text: string) =>
  expect(page.getByRole("banner").or(page.getByRole("main")).getByText(text, { exact: true }).first()).toBeVisible();

test("three people buy something, from the budget to the closed order", async ({ page: chen, browser }) => {
  test.setTimeout(150_000);
  await waitForGoodStart(chen);
  await chen.goto("/login?returnTo=/onboarding");
  await logIn(chen, "chen");
  await chen.waitForURL("/onboarding");
  const organization = `Browser Test purchase ${Date.now()}`;
  const slug = await createOrganization(chen, "purchase", organization);
  const at = (path: string) => `/o/${slug}/${path}`;

  await chen.goto(at("members"));
  const buyer = await invite(chen, browser, organization, bilal);
  const finance = await invite(chen, browser, organization, amira);
  const errors = [chen, buyer, finance].map(watchErrors);

  await test.step("the administrator prepares the company", async () => {
    await chen.goto(at("company"));
    await saveDialog(chen, "Edit", "Save details", async () => {
      await chen.getByLabel("Legal name (optional)").fill("Purchase Test LLC");
      await chen.getByLabel("Address (optional)").fill("Dubai");
    });
    await expect(chen.getByText("Purchase Test LLC")).toBeVisible();
    await chen.goto(at("approval-rules"));
    // Bilal is the only project manager and also the requester, so finance decides alone.
    await open(button(chen, "Change approval of requisitions"), chen.getByRole("dialog"));
    const steps = chen.getByRole("dialog").getByRole("button", { name: /^Remove step/ });
    while ((await steps.count()) > 0) await steps.last().click();
    await chen.getByLabel("Name").fill("Finance check");
    await chen.getByLabel("Decided by").selectOption("Finance approver");
    await button(chen, "Save rule").click();
    await expect(chen.getByText("1. Finance check")).toBeVisible();

    await chen.goto(at("projects"));
    await saveDialog(chen, "Add project", "Add project", async () => {
      await chen.getByLabel("Code").fill("TOWER-1");
      await chen.getByLabel("Name", { exact: true }).fill("Marina Tower");
    });
    await chen.getByRole("link", { name: /Marina Tower/ }).click();
    await saveDialog(chen, "Add site", "Add site", async () => {
      await chen.getByLabel("Name", { exact: true }).fill("North gate");
      await chen.getByLabel("Address").fill("Dubai Marina");
    });
    await saveDialog(chen, "Assign people", "Save people", async () => {
      for (const name of [/Bilal/, /Amira/]) await chen.getByRole("checkbox", { name }).check();
    });
    await chen.goto(at("projects/cost-categories"));
    await saveDialog(chen, "Add category", "Add category", () =>
      chen.getByLabel("Name", { exact: true }).fill("Electrical"),
    );
  });

  await test.step("one person proposes the budget, another approves it", async () => {
    await finance.goto(at("budgets"));
    await saveDialog(finance, "Add budget", "Add budget", async () => {
      await finance.getByRole("dialog").getByLabel("Project").selectOption("Marina Tower");
      await finance.getByLabel("Cost category").selectOption({ index: 1 });
    });
    await expect(finance.getByRole("heading", { name: "Marina Tower" })).toBeVisible();
    await buyer.goto(finance.url());
    await saveDialog(buyer, "Propose change", "Send for approval", async () => {
      await buyer.getByLabel("Amount (AED)").fill("10,000");
      await buyer.getByLabel("Reason").fill("Start of the project");
    });
    await expect(buyer.getByText("Waiting for approval")).toBeVisible();
    await finance.reload();
    await saveDialog(finance, "Approve increase of AED 10,000.00", "Approve change");
    await expect(finance.getByText("+AED 10,000.00")).toBeVisible();
  });

  await test.step("a request is written, submitted and approved", async () => {
    await buyer.goto(at("requisitions/new"));
    await expect(async () => {
      await buyer.getByLabel("Project").selectOption("Marina Tower");
      await expect(buyer.getByLabel("Site (optional)").getByRole("option")).toHaveCount(2, { timeout: 1000 });
    }).toPass();
    await buyer.getByLabel("Site (optional)").selectOption("North gate");
    await buyer.getByLabel("Cost category").selectOption({ index: 1 });
    await buyer.getByLabel("Needed by").fill(dayFromNow(30));
    await buyer.getByLabel("Why is it needed?").fill("Cables for floor 3");
    await buyer.getByLabel("Description").fill("Electrical cable");
    await buyer.getByLabel("Quantity").fill("100");
    await buyer.getByLabel("Unit", { exact: true }).fill("m");
    await buyer.getByLabel("Unit price (AED)").fill("50");
    await button(buyer, "Save draft").click();
    await expect(buyer.getByText("Check the request, then submit it for approval.")).toBeVisible();
    await saveDialog(buyer, "Submit for approval", "Submit for approval");
    await status(buyer, "Waiting for approval");

    await finance.goto(at("approvals"));
    await finance.getByRole("link", { name: /Request PR-/ }).click();
    await saveDialog(finance, "Approve", "Approve");
    await status(finance, "Approved");
  });

  await test.step("two offers are compared and one is selected", async () => {
    await buyer.reload();
    await buyer.getByRole("link", { name: "Add quotation" }).click();
    for (const [code, supplier, price] of [
      ["GULF", "Gulf Cables", "48"],
      ["DELTA", "Delta Trading", "52"],
    ] as const) {
      // The missing supplier is added without leaving the page.
      await expect(buyer.getByRole("heading", { name: "Add quotation" })).toBeVisible();
      await saveDialog(buyer, "Add supplier", "Add supplier", async () => {
        await buyer.getByLabel("Code").fill(code);
        await buyer.getByLabel("Name", { exact: true }).fill(supplier);
      });
      await buyer.getByLabel("Supplier", { exact: true }).selectOption(supplier);
      await buyer.getByLabel("Delivery date (optional)").fill(dayFromNow(14));
      await buyer.getByLabel("Unit price (AED)").fill(price);
      await button(buyer, "Save draft").click();
      await saveDialog(buyer, "Finish entry", "Finish entry");
      await status(buyer, "Ready to compare");
      await buyer.getByRole("link", { name: /^PR-/ }).click();
      if (code === "GULF") await buyer.getByRole("link", { name: "Add quotation" }).click();
    }
    const comparison = buyer.getByRole("table", { name: "Comparison of quotations" });
    await expect(comparison.getByRole("cell", { name: "AED 5,040.00 Lowest" })).toBeVisible();
    await buyer.getByRole("link", { name: /Gulf Cables/ }).click();
    await saveDialog(buyer, "Select offer of Gulf Cables", "Select offer", () =>
      buyer.getByLabel("Reason").fill("Lowest price"),
    );
    await saveDialog(buyer, "Create order", "Create order");
  });

  await test.step("the order is approved, issued and printed", async () => {
    await expect(buyer.getByRole("heading", { name: /^Order for PR-/ })).toBeVisible();
    await saveDialog(buyer, "Submit for approval", "Submit for approval");
    await status(buyer, "Waiting for approval");
    await finance.goto(at("approvals"));
    await finance.getByRole("link", { name: /Order for PR-/ }).click();
    await saveDialog(finance, "Approve", "Approve");
    await buyer.reload();
    await saveDialog(buyer, "Issue order", "Issue order");
    await expect(buyer.getByRole("heading", { name: /^PO-/ })).toBeVisible();
    const order = buyer.url();
    await buyer.getByRole("link", { name: "Print" }).click();
    await expect(buyer.getByRole("heading", { name: /^Purchase order PO-/ })).toBeVisible();
    await expect(buyer.getByText("Purchase Test LLC")).toBeVisible();
    await expectNoSidewaysScroll(buyer);
    await buyer.goto(order);
  });

  let invoice = "";
  await test.step("a part arrives, and an invoice for everything does not match", async () => {
    await finance.goto(buyer.url());
    await finance.getByRole("link", { name: "Record delivery" }).click();
    await finance.getByLabel("Accepted (m)").fill("80");
    await finance.getByLabel("Refused (m)").fill("20");
    await finance.getByLabel("Why was it refused?").fill("Broken");
    await button(finance, "Save and check").click();
    await saveDialog(finance, "Confirm delivery", "Confirm delivery");
    await status(finance, "Confirmed");
    await finance.getByRole("link", { name: /^PO-/ }).click();
    await status(finance, "Partly delivered");

    await buyer.reload();
    await buyer.getByRole("link", { name: "Enter invoice" }).click();
    await buyer.getByLabel("Supplier's invoice number").fill("INV-1");
    await buyer.getByLabel("Invoice date").fill(dayFromNow(0));
    await buyer.getByLabel("Quantity").fill("100");
    await buyer.getByLabel("Net (AED)").fill("4,800");
    await buyer.getByLabel("VAT (AED)", { exact: true }).fill("240");
    await buyer.getByLabel("Total (AED)").fill("5,040");
    await button(buyer, "Save and check").click();
    await status(buyer, "Does not match");
    await expect(buyer.getByText(/That is 20 m too much, AED 960.00 before VAT/)).toBeVisible();

    invoice = buyer.url();
    const files = buyer.getByRole("list", { name: "Files" });
    await buyer.getByLabel("Add files").setInputFiles([
      { name: "invoice.png", mimeType: "image/png", buffer: await buyer.screenshot() },
      { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("This is only text.") },
    ]);
    await expect(files.getByText(/The content is not what its name says/)).toBeVisible({ timeout: 20_000 });
    const download = buyer.waitForEvent("download");
    await files.getByRole("button", { name: "Download invoice.png" }).click({ timeout: 20_000 });
    expect((await download).suggestedFilename()).toBe("invoice.png");
    await expectNoSidewaysScroll(buyer);
  });

  await test.step("the rest arrives, so the same invoice matches and is authorized", async () => {
    await finance.getByRole("link", { name: "Record delivery" }).click();
    await expect(finance.getByLabel("Accepted (m)")).toHaveValue("20");
    await button(finance, "Save and check").click();
    await saveDialog(finance, "Confirm delivery", "Confirm delivery");
    await buyer.reload();
    await expect(async () => {
      await button(buyer, /^Check (again|invoice)$/).click({ timeout: 1000 });
      await status(buyer, "Matches");
    }).toPass();
    await expect(buyer.getByText(/Someone else must authorize it/)).toBeVisible();
    await finance.goto(invoice);
    await saveDialog(finance, "Authorize", "Authorize");
    await status(finance, "Authorized");
    await buyer.reload();
  });

  await test.step("the payment is recorded in two parts, then the order is closed", async () => {
    for (const [reference, amount] of [
      ["TT-1", "1,000"],
      ["TT-2", "4,040.00"],
    ] as const) {
      await saveDialog(buyer, "Record payment", "Record payment", async () => {
        await buyer.getByLabel("Amount (AED)").fill(amount);
        await buyer.getByLabel("Bank reference").fill(reference);
      });
      await expect(buyer.getByText(reference, { exact: false }).first()).toBeVisible();
    }
    await status(buyer, "Paid");
    await buyer.getByRole("link", { name: /^PO-/ }).click();
    await saveDialog(buyer, "Close order", "Close order");
    await status(buyer, "Closed");
    await expect(buyer.getByText("(done)")).toHaveCount(6);
  });

  await test.step("everyone can follow what happened", async () => {
    await finance.goto(buyer.url());
    await finance.getByLabel("Your comment").fill("Thank you, all done.");
    await button(finance, "Add comment").click();
    await expect(finance.getByRole("list", { name: "Comments" })).toContainText("Thank you, all done.");
    const history = finance.getByRole("list", { name: "History" });
    await expect(history).toContainText("Order closed");
    await expect(history).toContainText("Delivery confirmed");

    await finance.goto(at("dashboard"));
    await finance.getByRole("link", { name: /^Notifications, \d+ unread$/ }).click();
    await finance
      .getByRole("link", { name: /needs your approval/ })
      .first()
      .click();
    await expect(finance).toHaveURL(/\/(requisitions|purchase-orders|budgets)\//);
    await finance.goto(at("notifications"));
    await button(finance, "Mark all as read").click();
    await expect(finance.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
    await expect(finance.getByText("New", { exact: true })).toHaveCount(0);

    await finance.goto(at("reports"));
    const file = finance.waitForEvent("download");
    await button(finance, "Download spending").click();
    expect((await file).suggestedFilename()).toMatch(/\.csv$/);

    await chen.goto(at("audit-log"));
    await expect(chen.getByRole("cell", { name: "Order closed" })).toBeVisible();
    await expectNoSidewaysScroll(chen);
  });

  expect(errors.flat()).toEqual([]);
});
