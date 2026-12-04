import { test, expect } from "@playwright/test";
import config from "../app.config.js";

const base = "/king-bootstrap";
const identity = {
  user: {
    id: "test-user",
    email: "test@example.com",
    name: "Tester",
    emailVerified: true,
  },
  session: { id: "test-session", expiresAt: "2099-01-01T00:00:00Z" },
};

async function mockAuth(page, overrides = {}) {
  const requests = [];
  await page.route("https://kingauth.app/api/browser/**", async (route) => {
    const operation = new URL(route.request().url()).pathname.split(
      "/api/browser/",
    )[1];
    const data = route.request().postDataJSON();
    requests.push({ operation, data });
    const result = overrides[operation]?.(data, requests) || {
      status: 200,
      body:
        operation === "account/sessions"
          ? []
          : operation === "get-session"
            ? identity
            : operation === "sign-in/email"
              ? {
                  ...identity,
                  browserSession: {
                    token: "test-opaque-credential",
                    expiresAt: identity.session.expiresAt,
                  },
                }
              : {},
    };
    await route.fulfill({
      status: result.status,
      json: result.body,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  return requests;
}

test("every route loads directly and refreshes on static project-path hosting", async ({
  page,
}) => {
  await mockAuth(page);
  for (const [path, heading] of [
    ["/", "A strong foundation."],
    ["/page/signin", "Welcome back"],
    ["/page/verify-email", "Verify your email"],
    ["/page/forgot-password", "Forgot your password?"],
    ["/page/private", "Welcome back"],
  ]) {
    const response = await page.goto(base + path);
    expect(response.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      heading,
    );
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      heading,
    );
  }
});

test("sign in, refresh private page, account menu, and logout", async ({
  page,
}) => {
  const requests = await mockAuth(page);
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Existing-password1!");
  await page.getByRole("button", { name: "Remember this device: off" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Welcome, Tester.",
  );
  expect(
    requests.find((r) => r.operation === "sign-in/email").data.rememberMe,
  ).toBe(true);
  expect(
    requests.find((r) => r.operation === "sign-in/email").data.app.name,
  ).toBe(config.name);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Welcome, Tester.",
  );
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Account", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("test@example.com");
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Change password" }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Change email" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: "Signed-in sessions" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Current password", { exact: true })
    .fill("Existing-password1!");
  await page
    .getByRole("dialog")
    .getByLabel("New password", { exact: true })
    .fill("Updated-password1!");
  await page
    .getByRole("dialog")
    .getByLabel("Confirm new password", { exact: true })
    .fill("Updated-password1!");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByText("Password changed. Other King Auth sessions were signed out."),
  ).toBeVisible();
  expect(requests.find((r) => r.operation === "change-password").data).toEqual({
    currentPassword: "Existing-password1!",
    newPassword: "Updated-password1!",
  });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Logout" }).click();
  await expect(page).toHaveURL(/king-bootstrap\/$/);
  await page.goto(base + "/page/private");
  await expect(page).toHaveURL(/page\/signin/);
});

test("sign-in challenge asks for an email code and sends it with the next attempt", async ({
  page,
}) => {
  const requests = await mockAuth(page, {
    "sign-in/email": (data) =>
      !data.loginCode
        ? {
            status: 403,
            body: {
              code: "EMAIL_CODE_REQUIRED",
              message: "Enter the emailed sign-in code.",
            },
          }
        : null,
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Existing-password1!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByLabel("Sign-in code sent to your email"),
  ).toBeVisible();
  await page.getByLabel("Sign-in code sent to your email").fill("123456");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Welcome, Tester.",
  );
  expect(requests.some((r) => r.operation === "sign-in-code/send")).toBe(true);
});

test("verification can resend without a code and shows pending approval", async ({
  page,
}) => {
  const requests = await mockAuth(page, {
    "email-otp/verify-email": () => ({
      status: 200,
      body: { user: { approvalStatus: "pending" } },
    }),
  });
  await page.goto(base + "/page/verify-email");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(page.getByRole("status")).toContainText("a code is on its way");
  expect(
    requests.find((r) => r.operation === "email-otp/send-verification-otp")
      .data,
  ).toEqual({ email: "test@example.com", type: "email-verification" });
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "awaiting owner approval",
  );
});

test("password reset validates confirmation and submits the new password", async ({
  page,
}) => {
  const requests = await mockAuth(page);
  await page.goto(base + "/page/forgot-password");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByRole("button", { name: "Send reset code" }).click();
  await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByLabel("New password", { exact: true }).fill("New-password1!");
  await page.getByLabel("Confirm new password").fill("Different-password1!");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText("Passwords must match.");
  await page.getByLabel("Confirm new password").fill("New-password1!");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Password reset.");
  expect(
    requests.find((r) => r.operation === "email-otp/reset-password").data,
  ).toEqual({
    email: "test@example.com",
    otp: "123456",
    password: "New-password1!",
  });
});

test("a failed startup session check does not expose private content", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "king-auth:browser:https://kingauth.app/api/browser:app:/king-bootstrap/",
      JSON.stringify({
        token: "saved-credential",
        expiresAt: "2099-01-01T00:00:00Z",
        remember: true,
      }),
    ),
  );
  await mockAuth(page, {
    "get-session": () => ({
      status: 503,
      body: { message: "Auth service temporarily unavailable" },
    }),
  });
  await page.goto(base + "/page/private");
  await expect(page.getByRole("alert")).toHaveText(
    "Auth service temporarily unavailable",
  );
  await expect(page.getByText("Your project starts here.")).toHaveCount(0);
});

test("a revoked saved session redirects to sign in", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "king-auth:browser:https://kingauth.app/api/browser:app:/king-bootstrap/",
      JSON.stringify({
        token: "revoked-credential",
        expiresAt: "2099-01-01T00:00:00Z",
        remember: false,
      }),
    ),
  );
  await mockAuth(page, {
    "get-session": () => ({
      status: 401,
      body: { message: "Session revoked" },
    }),
  });
  await page.goto(base + "/page/private");
  await expect(page).toHaveURL(/page\/signin/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Welcome back",
  );
});

test("landing and sign in fit a small mobile screen", async ({ page }) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 320, height: 740 });
  for (const path of ["/", "/page/signin"]) {
    await page.goto(base + path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
