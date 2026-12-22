
const { test, expect } = require("@playwright/test");
const { randomUUID } = require("node:crypto");

const email = `m1-e2e-${randomUUID()}@example.com`;
const password = `Test-${randomUUID()}!`;

test.beforeAll(async ({ request }) => {
  const response = await request.post(
    "http://localhost:5000/api/auth/register",
    {
      data: {
        name: "Member 1 E2E Test",
        email,
        password,
        workspaceType: "individual",
      },
    }
  );

  expect(response.status()).toBe(201);
});

async function login(page) {
  await page.goto("/login");

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard\/?$/);
}

test("User can login successfully", async ({ page }) => {
  await login(page);

  await expect(
    page.getByText("Member 1 E2E Test", { exact: true }).first()
  ).toBeVisible();
});

test("User can logout successfully", async ({ page }) => {
  await login(page);

  await page.getByRole("button", {
    name: /sign out|logout|log out/i,
  }).click();

  await expect(page).toHaveURL(/\/login\/?$/);
});
