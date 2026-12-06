# King Bootstrap

A website starter template built with React, Tailwind CSS, shadcn/ui, and
King Auth. It includes a public landing page, sign in, email verification,
password recovery, and a private workspace with account controls.

The frontend supports GitHub Pages. An optional backend uses Cloudflare Workers,
D1, and Backblaze B2.

## Run locally

Install Node.js 24+ and Git, then run:

```sh
npm ci
npm run dev
```

Open the local URL printed in your terminal. Sign in with a King Auth account.

Sign-in offers an optional **Stay signed in for up to 3 years** checkbox. King Auth
stores remembered credentials in localStorage; otherwise it uses sessionStorage
with a one-day ceiling. The SDK silently checks saved sessions at startup. API
requests use short-lived access passes, cached in memory and renewed on demand
with `getAccessToken()`, without a timer or focus polling. The Worker verifies
passes locally using King Auth's cached signing keys. API 401 responses recheck
the session without replaying submitted changes. Revocation can take up to 30
minutes to reach the API. An expired/revoked remembered credential requires signing
in again; pass renewal does not extend its fixed expiry.

Customize the app name, logo, description, button color, and backend address in
`apps/web/app.config.js`. The appearance menu supports light, dark, and system
mode and remembers your choice.

To override the default settings, copy `apps/web/.env.example` to
`apps/web/.env.local` and update the values you need. The frontend does not
require the optional backend to run.

Local development uses the hosted development API automatically. Run only
`npm run dev`; Vite proxies `/api` to the `king-fitness-api-dev` Cloudflare Worker,
which uses its own `king-fitness-dev` database. Local sessions stay bound to
`http://localhost:5173`. Use that exact browser address when signing in.

Changes to the API are deployed by the **Development API** GitHub Actions
workflow on pushes to `main`. It provisions the Pulumi `dev` stack, applies
database migrations remotely, and deploys the Worker. The repository needs
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `PULUMI_ACCESS_TOKEN` secrets.

To run the backend locally instead, set
`VITE_API_PROXY_TARGET=http://127.0.0.1:8787` in `apps/web/.env.local`, then run:

```sh
npm run api
```

Before using database routes with the optional local Worker, initialize local D1:

```sh
npx wrangler d1 migrations apply DB --local --config services/api/wrangler.jsonc
```

Profile editing requires the optional API and the `0002_profile_settings.sql`
migration. It saves display names, profile images, and optional four-digit PINs.
Apply all migrations, including `0006_profile_goals.sql`, to save multiple goals chosen
in the profile creation wizard. PINs are hashed on the server; changing an owner profile does not change the
King Auth account name or password. Run profile API tests with
`npm run test -w services/api` (Node.js 24+).

Weight, height, age, and the preferred measurement units use
`0005_profile_measurements.sql`. Weight and height are stored in pounds and total
inches; the forms convert to kilograms and centimeters when metric is selected.

The Exercises library starts with Air Squats. Search and filters cover muscle group,
equipment, and difficulty; favorites and plans are saved per profile. Apply
`0007_exercise_library.sql` with the other migrations. Exercise illustrations are
private B2 objects; the API returns short-lived signed image URLs. List cards show
image 3 as a still. On the exercise details page, the three provided poses loop
automatically in the order 1–2–3–2–1 (a still image is used when reduced motion is enabled).

Start Workout offers a searchable workout list, a ready screen, guided exercises,
and a completion summary. Work and rest timers advance between sets automatically;
self-paced exercises use manual completion. Duration estimates include configured
timers and identify self-paced routines. The current run can recover after a refresh
in the same browser tab. Completed results save per profile to Progress, with retry
support that avoids duplicate history. Apply `0015_guided_workouts.sql` for this flow.

The list lives at `/page/workouts`; exercise details have their own page, starting
with `/page/workouts/air-squats`. Both require a signed-in session and selected
profile. When adding an exercise, also add its detail path to the static route
list in `apps/web/vite.config.js` so direct links work on GitHub Pages.

Storage deployments use repository variables `B2_ENDPOINT` and `B2_BUCKET`, and
encrypted secrets `B2_KEY_ID` and `B2_APPLICATION_KEY`. Use a read-only key scoped
to `workouts/`. To upload another exercise's provided illustrations, set bootstrap
B2 credentials and the bucket in the environment, then run:

```sh
node scripts/upload-exercise-assets.mjs "path/to/exercise-folder" exercise-id
```

The folder must contain `man`, `woman`, `boy`, and `girl` PNGs named
`{avatar}-{exercise-id}-{1,2,3}.png`. Uploading validates PNGs, skips unchanged files,
and retries temporary storage errors. Add new exercise metadata in a new migration.

### Sprite animations

`ExerciseAnimation` (`apps/web/src/components/exercise-animation.jsx`) plays a
transparent PNG or WebP containing equal-sized horizontal frames using CSS
`background-position` and `steps()`. It preloads and decodes the sheet before
displaying it, preserves the frame aspect ratio, and honors reduced motion.

```jsx
<ExerciseAnimation
  src={spriteUrl}
  frameCount={4}
  frameWidth={543}
  frameHeight={724}
  duration={1000}
  playing={true}
  reverse={false}
  loop={true}
  label="Lateral Shuffle demonstration"
/>
```

`duration` is milliseconds per pass (default 1000). `playing={false}` pauses at
the current frame. `reverse={true}` alternates forward and backward passes;
`loop={false}` runs one pass and holds the final frame. Playing and looping default
to true; reverse defaults to false. Change only `src` for different character
illustrations with the same frame dimensions.

Lateral Shuffle uses four 543 × 724 frames per character, with metadata in
`0009_lateral_shuffle.sql`. Its list tile shows frame 3 without animation; details
animate the sheet. Upload the supplied four PNG sheets with:

```sh
node scripts/upload-exercise-assets.mjs "path/to/Lateral Shuffle" lateral-shuffle --sprite
```

Sheet filenames are `{avatar}-lateral-shuffle.png` for man, woman, boy, and girl.

For custom playback orders, pass one-based frame numbers through `frameSequence`.
Lunges uses five poses with `frameSequence={[3, 1, 2, 3, 4, 5]}` and `duration={3000}`.
It repeats from the standing pose, frame 3. The source sheets are 2172 × 724 pixels;
CSS uses 434.4-pixel frame widths without modifying or stretching the artwork.
Upload these five-frame sheets with `--sprite --frames 5`. Catalog metadata is in
`0010_lunges.sql`, with the details route `/page/workouts/lunges`.

## Build

For quick JavaScript, JSX, and TypeScript checks, run `npm run lint`.
Use `npm run lint -w apps/web` for only the frontend, or `npm run lint:fix`
to apply ESLint's safe automatic fixes. Linting does not build the app or run tests.

```sh
npm run build
```

The production website is generated in `apps/web/dist`.

To build the frontend and type-check the backend:

```sh
npm run check
```

On Windows PowerShell, use `npm.cmd` if `npm` is blocked by execution policy.
