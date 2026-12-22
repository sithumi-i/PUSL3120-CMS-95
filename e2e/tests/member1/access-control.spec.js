
const { test, expect } = require("@playwright/test");
const { randomUUID } = require("node:crypto");

const API_URL = "http://localhost:5000/api";

const adminEmail = `m1-admin-${randomUUID()}@example.com`;
const viewerEmail = `m1-viewer-${randomUUID()}@example.com`;

const adminPassword = `Admin-${randomUUID()}!`;
const viewerPassword = `Viewer-${randomUUID()}!`;

test.beforeAll(async ({ request }) => {
  const registration = await request.post(
    `${API_URL}/auth/register`,
    {
      data: {
        name: "E2E Organization Admin",
        email: adminEmail,
        password: adminPassword,
        workspaceType: "organization",
        workspaceName: "E2E Test Organization",
      },
    }
  );

  expect(registration.status()).toBe(201);

  const login = await request.post(
    `${API_URL}/auth/login`,
    {
      data: {
        email: adminEmail,
        password: adminPassword,
      },
    }
  );

  expect(login.status()).toBe(200);

  const loginBody = await login.json();
  const accessToken = loginBody.data.accessToken;

  const invitation = await request.post(
    `${API_URL}/invitations`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      data: {
        email: viewerEmail,
        role: "viewer",
      },
    }
  );

  expect(invitation.status()).toBe(201);

  const invitationBody = await invitation.json();

  const acceptance = await request.post(
    `${API_URL}/invitations/accept`,
    {
      data: {
        token: invitationBody.data.invitationToken,
        name: "E2E Viewer",
        password: viewerPassword,
      },
    }
  );

  expect(acceptance.status()).toBe(201);
});

test("Viewer cannot access admin-only pages", async ({ page }) => {
  await page.goto("/login");

  await page.locator('input[type="email"]').fill(viewerEmail);

  await page.locator('input[type="password"]').fill(viewerPassword);

  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard\/?$/);

  await expect(
    page.getByRole("link", { name: /user management/i })
  ).toHaveCount(0);

  await expect(
    page.getByRole("link", { name: /invitations/i })
  ).toHaveCount(0);

  await page.goto("/users");

  await expect(page).toHaveURL(/\/dashboard\/?$/);

  await page.goto("/invitations");

  await expect(page).toHaveURL(/\/dashboard\/?$/);
});
