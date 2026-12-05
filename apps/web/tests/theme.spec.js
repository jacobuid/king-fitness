import { test, expect } from "@playwright/test";
import config from "../app.config.js";

const base = "/king-bootstrap/";
async function openPrivate(page) {
  await page.route("https://fitness-api.test/api/**", (route) => route.fulfill({ json: [] }));
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "king-auth:browser:https://kingauth.app/api/browser:app:/king-bootstrap/",
      JSON.stringify({ token: "test-token", expiresAt: "2099-01-01T00:00:00Z" }),
    );
  });
  await page.route("https://kingauth.app/api/browser/**", (route) => route.fulfill({
    json: {
      user: { id: "test-user", email: "test@example.com", name: "Tester" },
      session: { id: "test-session", expiresAt: "2099-01-01T00:00:00Z" },
    },
  }));
  await page.goto(base + "page/private");
}

async function chooseTheme(page, name) {
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("button", { name: "Choose theme" }).click();
  await page.getByRole("menuitemradio", { name, exact: true }).click();
}

test("app settings populate metadata, manifest, logo, and button color", async ({
  page,
  request,
}) => {
  await page.goto(base);
  await expect(page).toHaveTitle(`Sign in · ${config.name}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    config.description,
  );
  await expect(page.locator(".login-page__brand img")).toHaveAttribute(
    "src",
    `${base}${config.logo}`,
  );
  const manifest = await (
    await request.get(`${base}manifest.webmanifest`)
  ).json();
  expect(manifest).toMatchObject({
    name: config.name,
    description: config.description,
    id: base,
    start_url: base,
    scope: base,
  });
  expect(manifest.icons[0].src).toBe(`${base}${config.logo}`);
  const color = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue("--primary"),
  );
  expect(color).toBe(config.theme.primary);
  await page.goto(`${base}page/signin`);
  await expect(page).toHaveTitle(`Sign in · ${config.name}`);
});

test("system theme follows the OS; explicit preference survives reload and OS changes", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openPrivate(page);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await chooseTheme(page, "Light");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await chooseTheme(page, "Dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await chooseTheme(page, "System");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#09090b",
  );
});

test("dark mode updates surfaces and the theme control fits on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await openPrivate(page);
  await chooseTheme(page, "Dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(9, 9, 11)",
  );
  await expect(page.locator("body")).toHaveCSS("color", "rgb(250, 250, 250)");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto(`${base}page/signin`);
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
