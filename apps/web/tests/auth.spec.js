import { test, expect } from "@playwright/test";
import config from "../app.config.js";
import { spriteSheet } from "./fixtures/sprite-sheet.mjs";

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

async function fillPin(page, label, value) {
  const inputs = page.getByRole("group", { name: label, exact: true }).locator("input");
  for (let index = 0; index < 4; index++) await inputs.nth(index).fill(value[index] || "");
}

async function touchDrag(page, client, start, end, hold = 0) {
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart", touchPoints: [{ x: start.x, y: start.y }],
  });
  if (hold) await page.waitForTimeout(hold);
  for (let step = 1; step <= 10; step++) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove", touchPoints: [{
        x: start.x + (end.x - start.x) * step / 10,
        y: start.y + (end.y - start.y) * step / 10,
      }],
    });
    await page.waitForTimeout(16);
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function mockAuth(page, overrides = {}) {
  const requests = [];
  await page.route("https://fitness-api.test/api/**", (route) => route.fulfill({
    json: new URL(route.request().url()).pathname === "/api/workout-results"
      ? { totals: { workouts: 0, durationSeconds: 0, exercises: 0, sets: 0, reps: 0 }, workouts: [] } : [],
  }));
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
          : operation === "access-pass"
            ? { ...identity, accessPass: { token: "test-access-pass", expiresAt: "2099-01-01T00:00:00Z" } }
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

test("guided workout searches routines, runs timers and sets, and saves results to Progress", async ({ page }) => {
  await mockAuth(page);
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 900 });
  const exercises = [
    { id: "plank", name: "Plank", sets: 2, reps: null, workSeconds: 2, restSeconds: 1 },
    { id: "air-squats", name: "Air Squats", sets: 2, reps: 5, workSeconds: null, restSeconds: 1 },
    { id: "lunges", name: "Lunges", sets: null, reps: null, workSeconds: null, restSeconds: 0 },
  ];
  const workout = { id: "mixed", name: "Mixed routine", description: "My full body routine", exercises };
  const empty = { id: "empty", name: "Draft routine", exercises: [] };
  const extra = Array.from({ length: 22 }, (_, index) => ({
    ...workout, id: `extra-${index}`, name: `Routine ${index + 1}`,
  }));
  let completed = null;
  let saveAttempts = 0;
  await page.route("https://fitness-api.test/api/plans**", (route) =>
    route.fulfill({ json: [empty, ...extra, workout] }));
  await page.route("https://fitness-api.test/api/exercises**", (route) => route.fulfill({ json:
    exercises.map((exercise) => ({ ...exercise, instructions: ["Keep a steady posture."],
      formTips: ["Move with control."], images: [1, 2, 3].map((frame) =>
        `https://exercise-assets.test/${exercise.id}-${frame}.svg`) })),
  }));
  await page.route("https://exercise-assets.test/**", (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="30" fill="red"/></svg>',
  }));
  await page.route("https://fitness-api.test/api/workout-runs**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    expect(body.profileId).toBe("owner:test-user");
    if (path.endsWith("/complete")) {
      saveAttempts++;
      if (saveAttempts === 1) return route.fulfill({ status: 500, json: { error: "Try saving again" } });
      expect(body).toMatchObject({ exercisesCompleted: 3, setsCompleted: 5, repsCompleted: 10 });
      expect(body.durationSeconds).toBeLessThan(20);
      completed = { ...workout, id: "run-1", status: "completed", completedAt: Date.now(), ...body };
      return route.fulfill({ json: completed });
    }
    expect(body.workoutId).toBe("mixed");
    return route.fulfill({ status: 201, json: { ...workout, id: "run-1",
      startedAt: Date.now(), status: "active" } });
  });
  await page.route("https://fitness-api.test/api/workout-results**", (route) => route.fulfill({ json: {
    totals: { workouts: 1, durationSeconds: completed?.durationSeconds ?? 0, exercises: 3, sets: 5, reps: 10 },
    workouts: completed ? [completed] : [],
  } }));
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Start workout", exact: true }).click();
  await page.getByLabel("Search workouts").fill("Draft");
  await page.getByRole("button", { name: "Select Draft routine" }).click();
  await expect(page.getByRole("button", { name: "START!", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Change workout" }).click();
  await page.getByLabel("Search workouts").fill("Mixed");
  await page.getByRole("button", { name: "Select Mixed routine" }).click();
  await expect(page.getByText("My full body routine", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "START!", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Plank", exact: true })).toBeVisible();
  await expect(page.getByRole("timer", { name: "Starting in", exact: true })).toHaveText("5");
  await page.clock.runFor(5000);
  await expect(page.getByRole("timer", { name: "Starting in", exact: true })).toHaveCount(0);
  await expect(page.getByRole("timer", { name: "Work remaining", exact: true })).toHaveText("00:02");
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Rest", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const frozen = await page.getByRole("timer", { name: "Rest remaining" }).textContent();
  await page.clock.runFor(10000);
  await expect(page.getByRole("timer", { name: "Rest remaining" })).toHaveText(frozen);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("timer", { name: "Starting in", exact: true })).toHaveText("5");
  await page.clock.runFor(5000);
  await expect(page.getByRole("heading", { name: "Plank", exact: true })).toBeVisible();
  await expect(page.getByText("Set 2 of 2", { exact: true })).toBeVisible();
  await page.clock.runFor(2100);
  await expect(page.getByRole("timer", { name: "Work remaining" })).toHaveText("00:00");
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await page.clock.runFor(1100);
  await expect(page.getByRole("heading", { name: "Air Squats", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await expect(page.getByText("5 Reps", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next Set", exact: true }).click();
  await page.clock.runFor(1100);
  await page.getByRole("button", { name: "Complete", exact: true }).click();
  await page.clock.runFor(1100);
  await expect(page.getByRole("heading", { name: "Lunges", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Completed", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Workout complete!", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Finish Workout", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Retry saving", exact: true }).click();
  await expect(page.getByText("Saved to Progress.", { exact: true })).toBeVisible();
  expect(saveAttempts).toBe(2);
  await page.getByRole("button", { name: "Finish Workout", exact: true }).click();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(page.getByText("1 workout completed", { exact: true })).toBeVisible();
  await expect(page.getByText("Mixed routine", { exact: true })).toBeVisible();
});

test("an active workout survives refresh and can be left without saving completion", async ({ page }) => {
  await mockAuth(page);
  const workout = { id: "manual", name: "Self paced", description: "", exercises: [
    { id: "plank", name: "Plank", sets: null, reps: null, workSeconds: 60, restSeconds: 0 },
  ] };
  const run = { ...workout, id: "resume-run", status: "active", startedAt: Date.now() };
  let starts = 0;
  let abandoned = false;
  await page.route("https://fitness-api.test/api/plans**", (route) => route.fulfill({ json: [workout] }));
  await page.route("https://fitness-api.test/api/exercises**", (route) => route.fulfill({ json: [
    { ...workout.exercises[0], instructions: ["Brace your core."], formTips: [],
      images: ["https://exercise-assets.test/1.svg", "https://exercise-assets.test/2.svg", "https://exercise-assets.test/3.svg"] },
  ] }));
  await page.route("https://exercise-assets.test/**", (route) => route.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
  }));
  await page.route("https://fitness-api.test/api/workout-runs**", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: run });
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/abandon")) {
      abandoned = true;
      return route.fulfill({ json: { ok: true } });
    }
    expect(path).not.toContain("/complete");
    starts++;
    return route.fulfill({ status: 201, json: run });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Start workout", exact: true }).click();
  await page.getByRole("button", { name: "Select Self paced" }).click();
  await page.getByRole("button", { name: "START!", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.reload();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  expect(starts).toBe(1);
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  await page.getByRole("button", { name: "Workout options", exact: true }).click();
  await page.getByRole("menuitem", { name: "End Workout", exact: true }).click();
  let confirm = page.getByRole("dialog", { name: "End workout?" });
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Workout options", exact: true }).click();
  await page.getByRole("menuitem", { name: "End Workout", exact: true }).click();
  confirm = page.getByRole("dialog", { name: "End workout?" });
  await confirm.getByRole("button", { name: "End Workout", exact: true }).click();
  await expect(page.getByLabel("Search workouts")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  expect(abandoned).toBe(true);
});

test("workout editor saves optional targets and exercise order without running a workout", async ({ page }) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const catalog = [{ id: "air-squats", name: "Air Squats" }, { id: "plank", name: "Plank" }];
  let saved = null;
  let writes = 0;
  await page.route("https://fitness-api.test/api/exercises**", (route) =>
    route.fulfill({ json: catalog }));
  await page.route("https://fitness-api.test/api/plans**", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: saved ? [saved] : [] });
    const body = route.request().postDataJSON();
    expect(body.profileId).toBe("owner:test-user");
    writes++;
    saved = { id: "workout-1", name: body.name, exercises: body.exercises.map((item) =>
      ({ ...item, name: catalog.find((exercise) => exercise.id === item.id).name })) };
    return route.fulfill({ status: route.request().method() === "POST" ? 201 : 200, json: saved });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Workouts", exact: true }).click();
  await page.getByRole("button", { name: "Create workout", exact: true }).click();
  let editor = page.getByRole("dialog", { name: "Create workout", exact: true });
  await editor.getByLabel("Workout name", { exact: true }).fill("Strength and core");
  await editor.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(writes).toBe(1);
  expect(saved.exercises).toEqual([]);
  await expect(page.getByText("0 exercises", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit Strength and core" }).click();
  editor = page.getByRole("dialog", { name: "Edit workout", exact: true });
  await editor.getByRole("button", { name: "Air Squats", exact: true }).click();
  await editor.getByRole("button", { name: "Plank", exact: true }).click();
  let squats = editor.getByRole("region", { name: "Air Squats", exact: true });
  await expect(squats.getByLabel("Number of sets", { exact: true })).toBeDisabled();
  await squats.getByRole("switch", { name: "Has sets", exact: true }).click();
  await squats.getByLabel("Number of sets", { exact: true }).fill("3");
  await squats.getByRole("switch", { name: "Has reps", exact: true }).click();
  await squats.getByLabel("Number of reps", { exact: true }).fill("12");
  await expect(squats.getByLabel("Rest time", { exact: true })).toBeDisabled();
  await squats.getByRole("switch", { name: "Rest timer", exact: true }).click();
  await squats.getByLabel("Rest time", { exact: true }).click();
  let timer = page.getByRole("dialog", { name: "Rest time", exact: true });
  await timer.getByLabel("Minutes", { exact: true }).selectOption("2");
  await timer.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(squats.getByLabel("Rest time", { exact: true })).toHaveValue("00:00:30");
  await squats.getByLabel("Rest time", { exact: true }).click();
  timer = page.getByRole("dialog", { name: "Rest time", exact: true });
  await timer.getByLabel("Minutes", { exact: true }).selectOption("1");
  await timer.locator(".duration-picker__scroll").nth(2).evaluate((element) => {
    element.scrollTop = 45 * 44;
  });
  await expect(timer.getByLabel("Seconds", { exact: true })).toHaveValue("45");
  await timer.getByRole("button", { name: "Set time", exact: true }).click();
  let plank = editor.getByRole("region", { name: "Plank", exact: true });
  await plank.getByRole("switch", { name: "Work timer", exact: true }).click();
  await plank.getByLabel("Work time", { exact: true }).press("Enter");
  timer = page.getByRole("dialog", { name: "Work time", exact: true });
  await timer.getByLabel("Seconds", { exact: true }).selectOption("0");
  await expect(timer.getByRole("button", { name: "Set time", exact: true })).toBeDisabled();
  await timer.getByLabel("Hours", { exact: true }).selectOption("23");
  await timer.getByLabel("Minutes", { exact: true }).selectOption("59");
  await timer.getByLabel("Seconds", { exact: true }).selectOption("59");
  await timer.getByRole("button", { name: "Set time", exact: true }).click();
  await plank.getByRole("button", { name: "Collapse Plank" }).click();
  await squats.getByRole("button", { name: "Collapse Air Squats" }).click();
  await expect(plank.getByRole("switch", { name: "Work timer" })).toHaveCount(0);
  const plankRow = editor.getByRole("group", { name: "Plank exercise controls", exact: true });
  const squatRow = editor.getByRole("group", { name: "Air Squats exercise controls", exact: true });
  await plankRow.scrollIntoViewIfNeeded();
  let plankBounds = await plankRow.boundingBox();
  let squatBounds = await squatRow.boundingBox();
  await page.mouse.move(plankBounds.x + 50, plankBounds.y + plankBounds.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await expect(plankRow).toHaveClass(/swipe-delete-row--reordering/);
  await page.mouse.move(squatBounds.x + 50, squatBounds.y + squatBounds.height / 2 - 10,
    { steps: 10 });
  await expect(editor.getByRole("region", { name: "Workout exercises", exact: true })
    .locator("[data-exercise-id]").first()).toHaveAttribute("data-exercise-id", "plank");
  await page.mouse.up();
  await editor.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(saved.exercises.map((item) => item.id)).toEqual(["plank", "air-squats"]);
  expect(saved.exercises[0]).toMatchObject({ sets: null, reps: null, workSeconds: 86399, restSeconds: 0 });
  expect(saved.exercises[1]).toMatchObject({ sets: 3, reps: 12, workSeconds: null, restSeconds: 105 });
  await expect(page.getByText("2 exercises", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.getByRole("button", { name: "Edit Strength and core" }).click();
  editor = page.getByRole("dialog", { name: "Edit workout", exact: true });
  squats = editor.getByRole("region", { name: "Air Squats", exact: true });
  await expect(squats.getByLabel("Number of reps", { exact: true })).toHaveValue("12");
  await expect(squats.getByLabel("Rest time", { exact: true })).toHaveValue("00:01:45");
  await squats.getByRole("switch", { name: "Has reps", exact: true }).click();
  await squats.getByRole("button", { name: "Collapse Air Squats" }).click();
  await editor.getByRole("button", { name: "Collapse Plank" }).click();
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const touchSquats = editor.getByRole("group", { name: "Air Squats exercise controls", exact: true });
  const touchPlank = editor.getByRole("group", { name: "Plank exercise controls", exact: true });
  await touchSquats.scrollIntoViewIfNeeded();
  squatBounds = await touchSquats.boundingBox();
  plankBounds = await touchPlank.boundingBox();
  await touchDrag(page, touch,
    { x: squatBounds.x + 60, y: squatBounds.y + squatBounds.height / 2 },
    { x: plankBounds.x + 60, y: plankBounds.y + plankBounds.height / 2 - 10 }, 1100);
  await expect(editor.getByRole("region", { name: "Workout exercises", exact: true })
    .locator("[data-exercise-id]").first()).toHaveAttribute("data-exercise-id", "air-squats");
  squatBounds = await touchSquats.boundingBox();
  const start = { x: squatBounds.x + 140, y: squatBounds.y + squatBounds.height / 2 };
  await touchDrag(page, touch, start, { x: start.x - 20, y: start.y });
  await expect.poll(() => touchSquats.evaluate((element) =>
    element.style.getPropertyValue("--swipe-delete-offset"))).toBe("0px");
  await touchDrag(page, touch, start, { x: start.x - 90, y: start.y });
  await expect.poll(() => touchSquats.evaluate((element) =>
    element.style.getPropertyValue("--swipe-delete-offset"))).toBe("-80px");
  await touchSquats.getByRole("button", { name: "Remove Air Squats" }).click();
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(writes).toBe(2);
  await page.getByRole("button", { name: "Edit Strength and core" }).click();
  squats = editor.getByRole("region", { name: "Air Squats", exact: true });
  await expect(squats.getByLabel("Number of reps", { exact: true })).toHaveValue("12");
  await squats.getByRole("switch", { name: "Has reps", exact: true }).click();
  await expect(squats.getByRole("switch", { name: "Rest timer", exact: true }))
    .toBeChecked();
  await squats.getByRole("switch", { name: "Rest timer", exact: true }).click();
  await editor.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(writes).toBe(3);
  expect(saved.exercises[1].reps).toBeNull();
  expect(saved.exercises[1].restSeconds).toBe(0);
});

test("every route loads directly and refreshes on static project-path hosting", async ({
  page,
}) => {
  await mockAuth(page);
  for (const [path, heading] of [
    ["/", "Sign-in"],
    ["/page/signin", "Sign-in"],
    ["/page/verify-email", "Verify your email"],
    ["/page/forgot-password", "Forgot your password?"],
    ["/page/private", "Sign-in"],
    ["/page/workouts", "Sign-in"],
    ["/page/workouts/air-squats", "Sign-in"],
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

test("exercise library filters, favorites, animates, and saves exercises to plans", async ({ page }) => {
  await mockAuth(page);
  await page.clock.install();
  const exercise = {
    id: "air-squats", name: "Air Squats", muscleGroup: "Legs", equipment: "Bodyweight",
    difficulty: "Beginner", primaryMuscles: ["Quadriceps", "Glutes"],
    secondaryMuscles: ["Hamstrings", "Core", "Calves"], favorite: false,
    instructions: ["Stand with feet shoulder-width apart.", "Lower with control and stand tall."],
    formTips: ["Keep your knees tracking with your toes."],
    images: [1, 2, 3].map((frame) => `https://exercise-assets.test/man-${frame}.svg`),
  };
  const plans = [{ id: "empty-workout", name: "Build later", exercises: [] }];
  await page.route("https://exercise-assets.test/**", (route) => route.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="30" fill="red"/></svg>',
  }));
  await page.route("https://fitness-api.test/api/exercises**", (route) => {
    const request = route.request();
    if (request.method() === "PUT") {
      expect(request.postDataJSON().profileId).toBe("owner:test-user");
      exercise.favorite = request.postDataJSON().favorite;
      return route.fulfill({ json: { favorite: exercise.favorite } });
    }
    return route.fulfill({ json: [exercise] });
  });
  await page.route("https://fitness-api.test/api/plans**", (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      expect(body.profileId).toBe("owner:test-user");
      if (new URL(request.url()).pathname.endsWith("/empty-workout/exercises")) {
        plans[0].exercises.push({ id: body.exerciseId, name: "Air Squats" });
        return route.fulfill({ json: { ok: true } });
      }
      const plan = { id: "plan-1", name: body.name,
        exercises: [{ id: body.exerciseId, name: "Air Squats" }] };
      plans.push(plan);
      return route.fulfill({ status: 201, json: plan });
    }
    return route.fulfill({ json: plans });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await navigation.getByRole("link", { name: "Exercises", exact: true }).click();
  await expect(page.getByRole("link", { name: "View Air Squats" })).toBeVisible();
  const preview = page.getByRole("link", { name: "View Air Squats" }).locator("img");
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveAttribute("src", "https://exercise-assets.test/man-3.svg");
  await page.clock.runFor(1400);
  await expect(preview).toHaveAttribute("data-active", "true");
  await page.getByLabel("Search exercises").fill("quadriceps");
  await expect(page.getByRole("status")).toHaveText("1 exercise");
  await expect(page.getByRole("button", { name: "Filter by difficulty", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Show filters", exact: true }).click();
  await expect(page.getByRole("button", { name: "Hide filters", exact: true }))
    .toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Hide filters", exact: true }).click();
  await expect(page.getByRole("button", { name: "Filter by difficulty", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Show filters", exact: true }).click();
  await page.getByRole("button", { name: "Filter by difficulty", exact: true }).click();
  const filtersDrawer = page.getByRole("dialog", { name: "Difficulty", exact: true });
  const advanced = filtersDrawer.getByRole("button", { name: "Advanced", exact: true });
  await expect(advanced).toHaveAttribute("aria-pressed", "false");
  await expect(advanced).toHaveClass(/fitness-button--secondary/);
  await advanced.click();
  await expect(advanced).toHaveAttribute("aria-pressed", "true");
  await expect(advanced).toHaveClass(/fitness-button--primary-solid/);
  await filtersDrawer.getByRole("button", { name: "Beginner", exact: true }).click();
  await expect(advanced).toHaveAttribute("aria-pressed", "true");
  await filtersDrawer.getByRole("button", { name: "Beginner", exact: true }).click();
  await filtersDrawer.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("No exercises found", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("button", { name: "Favorite Air Squats", exact: true }).click();
  await expect(page.getByRole("button", { name: "Favorite Air Squats", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("1 exercise");
  await page.getByRole("link", { name: "View Air Squats" }).click();
  await expect(page).toHaveURL(/\/page\/workouts\/air-squats$/);
  const detail = page.getByRole("region", { name: "Exercise details", exact: true });
  await expect(detail.getByRole("heading", { name: "Air Squats", exact: true })).toBeVisible();
  const refreshed = await page.reload();
  expect(refreshed.status()).toBe(200);
  await expect(detail.getByText("Quadriceps, Glutes", { exact: true })).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Proper form" })).toBeVisible();
  const frames = detail.locator(".exercise-illustration__frame");
  const initial = await frames.evaluateAll((nodes) => nodes.findIndex((node) => node.dataset.active === "true"));
  await page.clock.runFor(700);
  await expect.poll(() => frames.evaluateAll((nodes) =>
    nodes.findIndex((node) => node.dataset.active === "true"))).not.toBe(initial);
  await detail.getByRole("button", { name: "Add to workout", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Add to a workout" });
  await picker.getByLabel("Workout name").fill("Leg day");
  await picker.getByRole("button", { name: "Create workout & add" }).click();
  await expect(picker).toHaveCount(0);
  await detail.getByRole("link", { name: "Back to Exercises", exact: true }).click();
  await expect(page).toHaveURL(/\/page\/workouts$/);
  await navigation.getByRole("link", { name: "Workouts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Leg day", exact: true })).toBeVisible();
  await expect(page.getByText("1 exercise", { exact: true })).toBeVisible();
  await navigation.getByRole("link", { name: "Exercises", exact: true }).click();
  await page.getByRole("button", { name: "Add to workout", exact: true }).click();
  await expect(page.getByRole("button", { name: "Leg day · Added" })).toBeDisabled();
  await page.getByRole("dialog", { name: "Add to a workout" })
    .getByRole("button", { name: "Build later", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Add to a workout" })).toHaveCount(0);
  await navigation.getByRole("link", { name: "Workouts", exact: true }).click();
  const later = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Build later", exact: true }),
  });
  await expect(later.getByText("1 exercise", { exact: true })).toBeVisible();
});

test("sprite exercise preloads, steps without blending, holds its last frame, and stays proportional", async ({ page }) => {
  await mockAuth(page);
  let releaseImage;
  const imageReady = new Promise((resolve) => { releaseImage = resolve; });
  await page.route("https://exercise-assets.test/shuffle.png", async (route) => {
    await imageReady;
    await route.fulfill({ contentType: "image/png", body: spriteSheet() });
  });
  await page.route("https://fitness-api.test/api/exercises**", (route) => route.fulfill({ json: [{
    id: "lateral-shuffle", name: "Lateral Shuffle", muscleGroup: "Legs", equipment: "Bodyweight",
    difficulty: "Beginner", primaryMuscles: ["Glutes", "Quadriceps"],
    secondaryMuscles: ["Core"], instructions: ["Stay low and step sideways."],
    formTips: ["Do not cross your feet."], images: [], favorite: false,
    sprite: { src: "https://exercise-assets.test/shuffle.png", frameCount: 4,
      frameWidth: 543, frameHeight: 724, duration: 1000, reverse: true, loop: false },
  }] }));
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Exercises", exact: true }).click();
  await page.getByRole("link", { name: "View Lateral Shuffle" }).click();
  const animation = page.locator(".exercise-animation");
  await expect(animation).toHaveAttribute("data-status", "loading");
  expect(await animation.evaluate((node) => getComputedStyle(node).backgroundImage)).toBe("none");
  releaseImage();
  await expect(animation).toHaveAttribute("data-status", "ready");
  const styles = await animation.evaluate((node) => {
    const css = getComputedStyle(node);
    return { timing: css.animationTimingFunction, duration: css.animationDuration,
      direction: css.animationDirection, iterations: css.animationIterationCount };
  });
  expect(styles.timing).toContain("jump-none");
  expect(styles.duration).toBe("1s");
  expect(styles.direction).toBe("alternate");
  expect(styles.iterations).toBe("1");
  const positions = await animation.evaluate((node) => {
    const animation = node.getAnimations()[0];
    animation.pause();
    return [0, 250, 500, 750, 1000, 1500].map((time) => {
      animation.currentTime = time;
      return parseFloat(getComputedStyle(node).backgroundPositionX);
    });
  });
  for (const [index, expected] of [0, 100 / 3, 200 / 3, 100, 100, 100].entries()) {
    expect(positions[index]).toBeCloseTo(expected, 3);
  }
  for (const width of [390, 820, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    const bounds = await animation.boundingBox();
    expect(bounds.width / bounds.height).toBeCloseTo(543 / 724, 2);
    expect(bounds.width).toBeLessThan(width);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(animation).toHaveCSS("animation-name", "none");
  await page.getByRole("link", { name: "Back to Exercises" }).click();
  await expect(page.locator(".exercise-animation")).toHaveAttribute("data-status", "ready");
  await expect(page.locator(".exercise-animation")).toHaveCSS("animation-name", "none");
  const still = await page.locator(".exercise-animation").evaluate((node) =>
    parseFloat(getComputedStyle(node).backgroundPositionX));
  expect(still).toBeCloseTo(200 / 3, 3);
});

test("Lunges follows its configured frame order and starts from the standing pose", async ({ page }) => {
  await mockAuth(page);
  await page.route("https://exercise-assets.test/lunges.png", (route) => route.fulfill({
    contentType: "image/png", body: spriteSheet(434.4, 724, 5),
  }));
  await page.route("https://fitness-api.test/api/exercises**", (route) => route.fulfill({ json: [{
    id: "lunges", name: "Lunges", muscleGroup: "Legs", equipment: "Bodyweight",
    difficulty: "Beginner", primaryMuscles: ["Quadriceps", "Glutes"], secondaryMuscles: ["Core"],
    instructions: ["Step forward, lower with control, then return to standing."],
    formTips: ["Keep your torso upright."], images: [], favorite: false,
    sprite: { src: "https://exercise-assets.test/lunges.png", frameCount: 5,
      frameWidth: 434.4, frameHeight: 724, duration: 3000, frameSequence: [3, 1, 2, 3, 4, 5] },
  }] }));
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Exercises", exact: true }).click();
  await page.getByRole("link", { name: "View Lunges" }).click();
  const animation = page.locator(".exercise-animation");
  await expect(animation).toHaveAttribute("data-status", "ready");
  const frames = await animation.evaluate((node) => {
    const animation = node.getAnimations()[0];
    animation.pause();
    return [250, 750, 1250, 1750, 2250, 2750, 3250].map((time) => {
      animation.currentTime = time;
      return Math.round(parseFloat(getComputedStyle(node).backgroundPositionX) / 25) + 1;
    });
  });
  expect(frames).toEqual([3, 1, 2, 3, 4, 5, 3]);
  const response = await page.reload();
  expect(response.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Lunges", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to Exercises" }).click();
  await expect(animation).toHaveAttribute("data-status", "ready");
  await expect(animation).toHaveCSS("background-position-x", "50%");
  await expect(animation).toHaveCSS("animation-name", "none");
});

test("bottom navigation preserves the profile and opens a separate Options drawer", async ({ page }) => {
  await mockAuth(page);
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  await page.getByRole("button", { name: "Tester Owner" }).click();
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  for (const name of ["Workouts", "Exercises", "Start workout", "Progress"]) {
    await navigation.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(navigation.getByRole("link", { name, exact: true }))
      .toHaveAttribute("aria-current", "page");
  }
  await page.reload();
  await expect(page.getByRole("heading", { name: "Progress", exact: true })).toBeVisible();
  for (const width of [390, 820]) {
    await page.setViewportSize({ width, height: 900 });
    await navigation.getByRole("button", { name: "More", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Options", exact: true });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Account", exact: true })).toHaveCount(0);
    await expect(drawer.getByRole("button", { name: "Close options" })).toBeVisible();
    await expect.poll(async () => Math.round((await drawer.boundingBox()).y)).toBe(0);
    const bounds = await drawer.boundingBox();
    expect(Math.round(bounds.width)).toBe(width < 768 ? width : width / 2);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Open profile menu" }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings.getByRole("button", { name: "Account", exact: true })).toBeVisible();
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
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Profiles",
  );
  expect(
    requests.find((r) => r.operation === "sign-in/email").data.rememberMe,
  ).toBe(false);
  expect(
    requests.find((r) => r.operation === "sign-in/email").data.app.name,
  ).toBe(config.name);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Profiles",
  );
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("button", { name: "Account", exact: true }).click();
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
  await page.getByRole("button", { name: "Logout" }).click();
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
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(
    page.getByLabel("Sign-in code sent to your email"),
  ).toBeVisible();
  await page.getByLabel("Sign-in code sent to your email").fill("123456");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Profiles",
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
  await page.getByLabel("Confirm new password", { exact: true }).fill("Different-password1!");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText("Passwords must match.");
  await page.getByLabel("Confirm new password", { exact: true }).fill("New-password1!");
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

test("remembered sign in persists for SDK restoration without signing in again", async ({ page }) => {
  const requests = await mockAuth(page);
  await page.goto(base + "/page/signin");
  const remember = page.getByRole("checkbox", { name: "Stay signed in for up to 3 years" });
  await expect(remember).not.toBeChecked();
  await remember.check();
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
  expect(requests.find((request) => request.operation === "sign-in/email").data.rememberMe).toBe(true);
  const storage = await page.evaluate(() => {
    const key = "king-auth:browser:https://kingauth.app/api/browser:app:/king-bootstrap/";
    return { remembered: Boolean(localStorage.getItem(key)), temporary: Boolean(sessionStorage.getItem(key)) };
  });
  expect(storage).toEqual({ remembered: true, temporary: false });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
  expect(requests.filter((request) => request.operation === "sign-in/email")).toHaveLength(1);
});

test("access passes are reused and renewed on demand without focus polling", async ({ page }) => {
  const clockStart = Date.parse("2030-01-01T00:00:00Z");
  await page.clock.install({ time: new Date(clockStart) });
  let issued = 0;
  const requests = await mockAuth(page, {
    "access-pass": () => ({ status: 200, body: { ...identity,
      accessPass: { token: `access-pass-${++issued}`,
        expiresAt: new Date(clockStart + issued * 60000).toISOString() },
    } }),
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("checkbox", { name: "Stay signed in for up to 3 years" }).check();
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await navigation.getByRole("link", { name: "Workouts", exact: true }).click();
  await expect(page.getByRole("link", { name: "Browse exercises" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await navigation.getByRole("link", { name: "Exercises", exact: true }).click();
  await expect(page.getByText("No exercises found", { exact: true })).toBeVisible();
  expect(issued).toBe(1);
  expect(requests.filter((request) => request.operation === "get-session")).toHaveLength(1);
  await page.clock.runFor(61000);
  expect(issued).toBe(1);
  await navigation.getByRole("link", { name: "Workouts", exact: true }).click();
  await expect(page.getByRole("link", { name: "Browse exercises" })).toBeVisible();
  expect(issued).toBe(2);
  expect(requests.filter((request) => request.operation === "sign-in/email")).toHaveLength(1);
});

test("API rejection rechecks a revoked session without replaying profile changes", async ({ page }) => {
  let revoked = false;
  let writes = 0;
  await mockAuth(page, {
    "get-session": () => revoked
      ? { status: 401, body: { message: "Session expired" } }
      : { status: 200, body: identity },
  });
  await page.route("https://fitness-api.test/api/profiles/**", (route) => {
    writes++;
    revoked = true;
    return route.fulfill({ status: 401, json: { error: "Session expired" } });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Edit Tester", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page).toHaveURL(/page\/signin/);
  expect(writes).toBe(1);
});

test("API authorization failure with a valid session does not start a refresh loop", async ({ page }) => {
  const requests = await mockAuth(page);
  let loads = 0;
  await page.route("https://fitness-api.test/api/profiles", (route) => {
    loads++;
    return route.fulfill({ status: 401, json: { error: "API access denied" } });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("API access denied");
  await expect.poll(() => requests.filter((request) => request.operation === "get-session").length)
    .toBe(2);
  expect(loads).toBe(1);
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
  await expect(
    page.getByRole("heading", { name: "Profiles", exact: true }),
  ).toHaveCount(0);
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
    "Sign-in",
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


test("sign-in matches mobile and tablet layouts and password visibility is accessible", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  for (const [name, width, height] of [
    ["mobile", 390, 844],
    ["tablet", 820, 1094],
    ["landscape", 844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(base + "/");
    await expect(page.getByRole("heading", { name: "Sign-in" })).toBeVisible();
    await expect(page.locator("header, footer")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    await expect(page.locator(".login-page")).toHaveCSS(
      "background-image",
      new RegExp(width < 640 ? "bg-login-mobile" : "bg-login-tablet"),
    );
    await page.locator(".login-page__brand img").evaluate((img) => img.decode());
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
  }
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("Existing-password1!");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Hide password" }))
    .toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("link", { name: "Forgot Password?" }).click();
  await expect(page).toHaveURL(/page\/forgot-password/);
});


test("workouts drag left to confirm deletion and use a single column matching Progress", async ({ page }) => {
  await mockAuth(page);
  let workouts = [
    { id: "hops", name: "Hops", exercises: [] },
    { id: "baseball", name: "Baseball Conditioning", exercises: [] },
  ];
  let attempts = 0;
  await page.route("https://fitness-api.test/api/plans**", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: workouts });
    expect(route.request().method()).toBe("DELETE");
    expect(route.request().postDataJSON()).toEqual({ profileId: "owner:test-user" });
    expect(new URL(route.request().url()).pathname).toBe("/api/plans/hops");
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 500, json: { error: "Please try again." } });
    workouts = workouts.filter((item) => item.id !== "hops");
    return route.fulfill({ json: { ok: true } });
  });
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Tester Owner" }).click();
  await page.getByRole("link", { name: "Workouts", exact: true }).click();
  const hops = page.getByRole("group", { name: "Hops workout controls", exact: true });
  const baseball = page.getByRole("group", { name: "Baseball Conditioning workout controls", exact: true });
  const first = await hops.boundingBox();
  const second = await baseball.boundingBox();
  expect(Math.abs(first.x - second.x)).toBeLessThan(1);
  expect(first.width).toBeLessThanOrEqual(720);
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
  await page.mouse.move(first.x + 150, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + 60, first.y + first.height / 2, { steps: 10 });
  await page.mouse.up();
  await hops.getByRole("button", { name: "Delete Hops", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Delete workout?", exact: true });
  await expect(dialog).toContainText("Saved results will remain in Progress.");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(attempts).toBe(0);
  await hops.focus();
  await hops.press("Delete");
  await hops.getByRole("button", { name: "Delete Hops", exact: true }).click();
  await dialog.getByRole("button", { name: "Delete workout", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Please try again.");
  await expect(page.getByRole("group", {
    name: "Hops workout controls", exact: true, includeHidden: true,
  })).toHaveCount(1);
  await dialog.getByRole("button", { name: "Delete workout", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(hops).toHaveCount(0);
  await expect(baseball).toBeVisible();
  await expect(page.getByText("Hops deleted.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  const progress = await page.getByRole("region", { name: "Workout progress history" }).boundingBox();
  expect(Math.abs(progress.width - first.width)).toBeLessThan(1);
});

test("viewport stays fixed while profile and workout lists scroll internally", async ({ page }, testInfo) => {
  await mockAuth(page);
  const members = Array.from({ length: 12 }, (_, index) => ({
    id: `member-${index}`, name: `Member ${index + 1}`, role: "Member", avatar: "woman",
  }));
  await page.route("https://fitness-api.test/api/profiles", (route) =>
    route.fulfill({ json: members }));
  await page.route("https://fitness-api.test/api/plans**", (route) => route.fulfill({
    json: Array.from({ length: 20 }, (_, index) => ({
      id: `routine-${index}`, name: `Routine ${index + 1}`, exercises: [],
    })),
  }));
  await page.setViewportSize({ width: 820, height: 1094 });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  const list = page.getByRole("group", { name: "Choose a profile", exact: true });
  for (const [width, height] of [[390, 844], [820, 1094], [1180, 768]]) {
    await page.setViewportSize({ width, height });
    await page.locator(".profiles__logo").evaluate((img) => img.decode());
    await expect(list).toBeVisible();
    const sizing = await list.evaluate((element) => ({
      height: element.clientHeight,
      total: element.scrollHeight,
      row: element.querySelector(".profile-row").getBoundingClientRect().height,
    }));
    expect(sizing.total).toBeGreaterThan(sizing.height);
    expect(sizing.height / (sizing.row + 12)).toBeGreaterThan(2.5);
    expect(sizing.height / (sizing.row + 12)).toBeLessThanOrEqual(4.1);
    const add = await page.getByRole("button", { name: "Add Profile", exact: true }).boundingBox();
    const manage = await page.getByRole("button", { name: "Delete Profile", exact: true }).boundingBox();
    expect(add.y + add.height).toBeLessThanOrEqual(height);
    expect(manage.y + manage.height).toBeLessThanOrEqual(height);
    await list.getByRole("button", { name: "Member 12 Member", exact: true }).focus();
    await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => ({
      height: document.documentElement.scrollHeight, windowY: window.scrollY,
    }))).toEqual({ height, windowY: 0 });
    await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`profiles-${width}.png`) });
  }
  await page.getByRole("button", { name: "Tester Owner", exact: true }).click();
  await page.getByRole("link", { name: "Workouts", exact: true }).click();
  const content = page.locator(".profiles__content");
  await page.getByRole("button", { name: "Edit Routine 20", exact: true }).focus();
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  expect(await page.evaluate(() => ({
    height: document.documentElement.scrollHeight, windowY: window.scrollY,
  }))).toEqual({ height: 768, windowY: 0 });
});

test("profile selection uses the signed-in owner and exposes settings and wizard entry", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
  const owner = page.getByRole("button", { name: "Tester Owner" });
  await expect(owner).toHaveAttribute("aria-pressed", "true");
  for (const [name, width, height] of [["mobile", 390, 844], ["tablet", 820, 1094]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator(".profiles__logo").evaluate((img) => img.decode());
    const rowBounds = await page.locator(".profile-row").first().boundingBox();
    const editBounds = await page.getByRole("button", { name: "Edit Tester", exact: true })
      .boundingBox();
    expect(Math.abs(editBounds.y + editBounds.height / 2 - rowBounds.y - rowBounds.height / 2))
      .toBeLessThan(1);
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
  }
  await page.getByRole("button", { name: "Add Profile", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Create profile");
  for (const [width, height] of [[390, 844], [820, 1094]]) {
    await page.setViewportSize({ width, height });
    const bounds = await page.getByRole("dialog").boundingBox();
    expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(1);
    expect(Math.abs(bounds.y + bounds.height / 2 - height / 2)).toBeLessThan(1);
  }
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const back = page.getByRole("link", { name: "Back", exact: true });
  await expect(back).toHaveCount(0);
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("button", { name: "Change profile", exact: true }).click();
  await expect(back).toBeVisible();
  const bounds = await back.boundingBox();
  expect(Math.abs(bounds.x + bounds.width / 2 - 410)).toBeLessThan(2);
  await back.click();
  await expect(back).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
  await page.reload();
  await expect(back).toHaveCount(0);
});


test("delete confirmation defaults to cancel, protects owner, and handles member deletion", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  let deletes = 0;
  await page.route("https://fitness-api.test/api/**", (route) => {
    if (route.request().method() === "DELETE") {
      deletes++;
      return route.fulfill(deletes === 1
        ? { status: 500, json: { error: "Could not delete profile. Try again." } }
        : { json: { ok: true } });
    }
    return route.fulfill({ json: [{ id: "member-1", name: "Sarah" }] });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Delete Profile", exact: true });
  await trigger.click();
  await expect(page.getByRole("button", { name: "Done", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete Tester", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Are you sure?");
  await expect(dialog).toContainText("owner profile");
  await expect(dialog.getByRole("button", { name: "Delete Profile" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Delete Tester", exact: true })).toBeFocused();
  const deleteSarah = page.getByRole("button", { name: "Delete Sarah", exact: true });
  await deleteSarah.click();
  await expect(dialog).toContainText("Delete Sarah's profile?");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(deletes).toBe(0);
  await deleteSarah.click();
  for (const [name, width, height] of [["mobile", 390, 844], ["tablet", 820, 1094]]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
  }
  await dialog.getByRole("button", { name: "Delete Profile" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Could not delete profile. Try again.");
  await expect(page.getByRole("button", { name: "Sarah Member", includeHidden: true }))
    .toHaveCount(1);
  await dialog.getByRole("button", { name: "Delete Profile" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sarah Member" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tester Owner" }))
    .toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Tester", exact: true })).toBeVisible();
});


test("profile editor fills the viewport, scrolls under a fixed header, saves and enters the site", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  let saved = null;
  let submitted = null;
  let unlocks = 0;
  await page.route("https://fitness-api.test/api/**", (route) => {
    const request = route.request();
    if (request.method() === "PUT") {
      submitted = request.postDataJSON();
      saved = { id: "owner:test-user", name: submitted.name, avatar: submitted.avatar,
        hasPin: Boolean(submitted.pin), role: "Owner", weightLb: submitted.weightLb,
        heightInches: submitted.heightInches, age: submitted.age,
        measurementUnit: submitted.measurementUnit };
      return route.fulfill({ json: saved });
    }
    if (request.method() === "POST") {
      unlocks++;
      return route.fulfill(request.postDataJSON().pin === "0123"
        ? { json: { ok: true } }
        : { status: 403, json: { error: "Incorrect PIN. Try again." } });
    }
    return route.fulfill({ json: saved ? [saved] : [] });
  });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Edit Tester", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await expect(page).toHaveURL(/page\/private/);
  for (const [name, width, height] of [["mobile", 390, 600], ["tablet", 820, 1094]]) {
    await page.setViewportSize({ width, height });
    const bounds = await dialog.boundingBox();
    expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(1);
    expect(Math.abs(bounds.y + bounds.height / 2 - height / 2)).toBeLessThan(1);
    expect(bounds.x).toBeGreaterThanOrEqual(8);
    expect(bounds.x).toBeLessThanOrEqual(18);
    expect(bounds.y).toBeGreaterThanOrEqual(8);
    expect(bounds.y).toBeLessThanOrEqual(18);
    expect(height - bounds.y - bounds.height).toBeGreaterThanOrEqual(8);
    const header = dialog.locator(".app-dialog__header");
    const before = await header.boundingBox();
    await dialog.locator(".app-dialog__body").evaluate((body) => { body.scrollTop = body.scrollHeight; });
    expect((await header.boundingBox()).y).toBe(before.y);
    await expect(dialog.getByRole("button", { name: "Save changes" })).toBeVisible();
    await dialog.locator(".app-dialog__body").evaluate((body) => { body.scrollTop = 0; });
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
  }
  await page.getByLabel("Name", { exact: true }).fill("Sam");
  await page.getByLabel("Pounds (lb)", { exact: true }).fill("190");
  await page.getByLabel("Feet (ft)", { exact: true }).fill("6");
  await page.getByLabel("Inches (in)", { exact: true }).fill("2");
  await page.getByLabel("Age (years)", { exact: true }).fill("40");
  await dialog.getByText("Girl", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Girl", exact: true })).toBeChecked();
  const pin = page.getByRole("group", { name: "Set a PIN (optional)", exact: true });
  await expect(pin.locator("input")).toHaveCount(4);
  await expect(pin.locator("input").first()).toHaveAttribute("maxlength", "1");
  await fillPin(page, "Set a PIN (optional)", "123");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  expect(submitted).toBeNull();
  await fillPin(page, "Set a PIN (optional)", "0123");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  expect(submitted).toEqual({ name: "Sam", avatar: "girl", pin: "0123",
    weightLb: 190, heightInches: 74, age: 40, measurementUnit: "imperial" });
  const profile = page.getByRole("button", { name: "Sam Owner", exact: true });
  await expect(profile.locator("img")).toHaveAttribute("src", /girl-profile.png$/);
  await page.getByRole("button", { name: "Edit Sam", exact: true }).click();
  await expect(page.getByLabel("Pounds (lb)", { exact: true })).toHaveValue("190");
  await expect(page.getByLabel("Age (years)", { exact: true })).toHaveValue("40");
  await page.getByRole("switch", { name: "Use metric (kg / cm)" }).check();
  await expect(page.getByLabel("Kilograms (kg)", { exact: true })).toHaveValue("86.2");
  await expect(page.getByLabel("Centimeters (cm)", { exact: true })).toHaveValue("188");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await profile.click();
  await expect(dialog).toContainText("Enter PIN");
  await fillPin(page, "Profile PIN", "9999");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Incorrect PIN. Try again.");
  await fillPin(page, "Profile PIN", "0123");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Sam." })).toBeVisible();
  expect(unlocks).toBe(2);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome, Sam." })).toBeVisible();
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("button", { name: "Change profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profiles", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Sam." })).toBeVisible();
});


test("profile wizard preserves drafts, cancels without creating, and creates only at the last step", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  const created = [];
  let attempts = 0;
  let failNext = false;
  await page.route("https://fitness-api.test/api/**", async (route) => {
    if (route.request().method() === "POST") {
      attempts++;
      if (failNext) {
        failNext = false;
        return route.fulfill({ status: 500, json: { error: "Please try again." } });
      }
      const data = route.request().postDataJSON();
      const profile = { id: "member-" + attempts, name: data.name, avatar: data.avatar,
        hasPin: Boolean(data.pin), goals: data.goals, role: "Member", weightLb: data.weightLb,
        heightInches: data.heightInches, age: data.age, measurementUnit: data.measurementUnit };
      created.push({ ...profile, submittedPin: data.pin });
      return route.fulfill({ status: 201, json: profile });
    }
    return route.fulfill({ json: created.map(({ submittedPin: _submittedPin, ...profile }) => profile) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const add = page.getByRole("button", { name: "Add Profile", exact: true });
  const next = page.getByRole("button", { name: "Next", exact: true });
  const previous = page.getByRole("button", { name: "Previous", exact: true });
  const cancel = dialog.getByRole("button", { name: "Close", exact: true });
  for (let cancelStep = 0; cancelStep < 4; cancelStep++) {
    await add.click();
    await expect(dialog.getByRole("status")).toContainText("Step 1 of 4");
    if (cancelStep === 0) {
      await page.evaluate(() => document.fonts.ready);
      const title = dialog.getByRole("heading", { name: "Create profile", exact: true });
      await expect(title).toHaveCSS("font-family", /Bebas Neue/);
      await expect(title).toHaveCSS("font-size", "28px");
      await expect(dialog.locator(".app-dialog__description")).toHaveCSS("font-size", "16px");
      await expect(dialog.locator(".wizard-progress__label").first()).toHaveCSS("font-size", "14px");
      await page.screenshot({ path: testInfo.outputPath("wizard-name.png"), fullPage: true });
    }
    await expect(previous).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
    const previousBounds = await previous.boundingBox();
    const nextBounds = await next.boundingBox();
    expect(Math.abs(previousBounds.width - nextBounds.width)).toBeLessThan(1);
    expect(previousBounds.y).toBe(nextBounds.y);
    if (cancelStep > 0) {
      await page.getByLabel("Name", { exact: true }).fill("Discarded draft");
      await next.click();
    }
    if (cancelStep > 1) {
      await page.getByRole("checkbox", { name: "Do not use a PIN" }).check();
      await next.click();
    }
    if (cancelStep > 2) await next.click();
    await cancel.click();
    await expect(dialog).toHaveCount(0);
    expect(attempts).toBe(0);
  }
  await add.click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
  await next.click();
  await expect(dialog.getByRole("status")).toContainText("Step 1 of 4");
  await page.getByLabel("Name", { exact: true }).fill("Sarah");
  await page.getByLabel("Pounds (lb)", { exact: true }).fill("180");
  await page.getByLabel("Feet (ft)", { exact: true }).fill("5");
  await page.getByLabel("Inches (in)", { exact: true }).fill("10");
  await page.getByLabel("Age (years)", { exact: true }).fill("31");
  const metric = page.getByRole("switch", { name: "Use metric (kg / cm)" });
  await metric.check();
  await expect(page.getByLabel("Kilograms (kg)", { exact: true })).toHaveValue("81.6");
  await expect(page.getByLabel("Centimeters (cm)", { exact: true })).toHaveValue("177.8");
  await metric.uncheck();
  await expect(page.getByLabel("Pounds (lb)", { exact: true })).toHaveValue("180");
  await expect(page.getByLabel("Feet (ft)", { exact: true })).toHaveValue("5");
  await expect(page.getByLabel("Inches (in)", { exact: true })).toHaveValue("10");
  await metric.check();
  await next.click();
  const noPin = page.getByRole("checkbox", { name: "Do not use a PIN" });
  const pinInputs = page.getByRole("group", { name: "PIN (optional)", exact: true }).locator("input");
  await expect(noPin).not.toBeChecked();
  await next.click();
  await expect(dialog.getByRole("status")).toContainText("Step 2 of 4");
  await fillPin(page, "PIN (optional)", "123");
  await next.click();
  await expect(dialog.getByRole("status")).toContainText("Step 2 of 4");
  await noPin.check();
  await expect(pinInputs.first()).toBeDisabled();
  for (let index = 0; index < 4; index++) await expect(pinInputs.nth(index)).toHaveValue("");
  await noPin.uncheck();
  await expect(pinInputs.first()).toBeEnabled();
  await pinInputs.first().fill("0");
  await expect(pinInputs.nth(1)).toBeFocused();
  await page.keyboard.press("Backspace");
  await expect(pinInputs.first()).toBeFocused();
  await expect(pinInputs.first()).toHaveValue("");
  await pinInputs.first().evaluate((input) => {
    const clipboard = new DataTransfer();
    clipboard.setData("text/plain", "0123");
    input.dispatchEvent(new ClipboardEvent("paste", {
      clipboardData: clipboard, bubbles: true, cancelable: true,
    }));
  });
  await expect(pinInputs.nth(3)).toHaveValue("3");
  await next.click();
  await expect(next).toBeVisible();
  await expect(page.getByRole("button", { name: "Create", exact: true })).toHaveCount(0);
  await dialog.getByText("Woman", { exact: true }).click();
  await previous.click();
  await expect(pinInputs.first()).toHaveValue("0");
  await previous.click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Sarah");
  await next.click();
  await next.click();
  await expect(page.getByRole("radio", { name: "Woman", exact: true })).toBeChecked();
  await page.screenshot({ path: testInfo.outputPath("wizard-type.png"), fullPage: true });
  expect(attempts).toBe(0);
  await next.click();
  await expect(dialog.getByRole("status")).toContainText("Step 4 of 4");
  await expect(dialog.locator('[aria-current="step"]')).toHaveText("4Goals");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  expect(attempts).toBe(0);
  await dialog.getByText("Build muscle", { exact: true }).click();
  await dialog.getByText("Improve fitness", { exact: true }).click();
  await previous.click();
  await expect(page.getByRole("radio", { name: "Woman", exact: true })).toBeChecked();
  await next.click();
  await expect(page.getByRole("checkbox", { name: "Build muscle", exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Improve fitness", exact: true })).toBeChecked();
  await page.screenshot({ path: testInfo.outputPath("wizard-goal.png"), fullPage: true });
  failNext = true;
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Please try again.");
  expect(created).toHaveLength(0);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sarah Member", exact: true })).toBeVisible();
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ name: "Sarah", avatar: "woman",
    goals: ["build-muscle", "improve-fitness"],
    submittedPin: "0123", weightLb: 180, heightInches: 70, age: 31, measurementUnit: "metric" });
  await add.click();
  await page.getByLabel("Name", { exact: true }).fill("No PIN profile");
  await next.click();
  await noPin.check();
  await next.click();
  await dialog.getByText("Boy", { exact: true }).click();
  await next.click();
  await dialog.getByText("Get healthier", { exact: true }).click();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(created[1]).toMatchObject({ name: "No PIN profile", avatar: "boy",
    goals: ["get-healthier"], submittedPin: null });
  await page.getByRole("button", { name: "No PIN profile Member", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome, No PIN profile." })).toBeVisible();
});

test("avatar carousel supports keyboard, mouse drag, touch release and touch cancellation", async ({
  page,
}, testInfo) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(base + "/page/signin");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Existing-password1!");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByRole("button", { name: "Edit Tester", exact: true }).click();
  const picker = page.getByRole("group", { name: "Profile avatars", exact: true });
  const viewport = picker.locator(".carousel__viewport");
  await expect(viewport).toHaveCSS("mask-image", /linear-gradient/);
  async function expectCentered() {
    await expect.poll(() => viewport.evaluate((element) => {
      const selected = element.querySelector(".carousel__item--selected");
      return Math.abs(selected.offsetLeft + selected.offsetWidth / 2
        - element.scrollLeft - element.clientWidth / 2);
    })).toBeLessThan(2);
  }
  await expectCentered();
  await expect(picker.getByRole("button")).toHaveCount(0);
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Woman", exact: true })).toBeChecked();
  await expectCentered();
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Boy", exact: true })).toBeChecked();
  await expectCentered();
  await page.screenshot({ path: testInfo.outputPath("avatar-carousel.png"), fullPage: true });
  await page.keyboard.press("Home");
  await expectCentered();
  let bounds = await viewport.boundingBox();
  const centerY = bounds.y + bounds.height * 0.45;
  await page.mouse.move(bounds.x + bounds.width * 0.8, centerY);
  await page.mouse.down();
  const cardWidth = await viewport.locator(".carousel__item").first()
    .evaluate((item) => item.offsetWidth);
  await page.mouse.move(bounds.x + bounds.width * 0.8 - cardWidth * 0.45, centerY, { steps: 8 });
  const approaching = viewport.locator(".carousel__item").nth(1);
  await expect.poll(() => approaching.evaluate((item) =>
    Number(item.style.getPropertyValue("--carousel-item-proximity")),
  )).toBeGreaterThan(0.3);
  const scale = await approaching.locator(".avatar-picker__frame").evaluate((frame) =>
    new DOMMatrixReadOnly(getComputedStyle(frame).transform).a,
  );
  expect(scale).toBeGreaterThanOrEqual(0.76);
  expect(scale).toBeLessThan(1);
  await page.mouse.move(bounds.x + bounds.width * 0.15, centerY, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole("radio", { name: "Man", exact: true })).not.toBeChecked();
  await expectCentered();

  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  for (const release of ["touchEnd", "touchCancel"]) {
    await viewport.focus();
    await page.keyboard.press("Home");
    await expect(page.getByRole("radio", { name: "Man", exact: true })).toBeChecked();
    await expectCentered();
    bounds = await viewport.boundingBox();
    const startX = bounds.x + bounds.width * 0.85;
    const endX = bounds.x + bounds.width * 0.1;
    const y = bounds.y + bounds.height * 0.45;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [{ x: startX, y }],
    });
    for (let step = 1; step <= 12; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: [{ x: startX + (endX - startX) * step / 12, y }],
      });
    }
    // A held finger must not commit selection before release/cancellation.
    await page.waitForTimeout(200);
    await expect(page.getByRole("radio", { name: "Man", exact: true })).toBeChecked();
    await session.send("Input.dispatchTouchEvent", { type: release, touchPoints: [] });
    await expect(page.getByRole("radio", { name: "Man", exact: true })).not.toBeChecked();
    await expectCentered();
  }
  await session.detach();
  await page.setViewportSize({ width: 820, height: 1094 });
  await expectCentered();
});
