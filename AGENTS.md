# Repository instructions

## Purpose and architecture

Reusable website template. Keep defaults portable; add product-specific features
only when requested. The frontend must run without the optional data/storage API.

- `apps/web`: React, Vite, React Router, Tailwind CSS v4, shadcn/ui.
- GitHub Pages hosts the static frontend; Cloudflare Workers run the trusted API.
- King Auth owns identity/sessions, D1 owns application data, B2 owns files.
- Keep these layers separate. Never expose backend credentials in client bundles.

## Frontend

- Use shadcn/ui controls from `apps/web/src/components/ui`; do not rebuild
  accessible primitives. Preserve `components.json` and the `@/` alias.
- Use Tailwind for layout/responsiveness and BEM styles for complex presentation
  or animations. Theme tokens live in `apps/web/src/style.css`.
- Public app identity, logo, button color, and API settings belong in
  `apps/web/app.config.js`. Metadata/manifest and King Auth app identity derive
  from it. Use semantic shadcn tokens for light/dark/system; primary colors belong
  on buttons, not page text or surfaces.
- Sass is not installed. Configure it before adding SCSS; retain the Tailwind CSS
  entry separately. Do not migrate existing styles incidentally.
- Preserve accessible labels, keyboard interaction, and responsive layouts.
- Preserve these routes unless requested otherwise: `/`, `/page/signin`,
  `/page/verify-email`, `/page/forgot-password`, `/page/private`.
- Update both React Router and the static route list in `apps/web/vite.config.js`
  when adding routes. Direct links/refreshes must work without hash routing or an
  SPA fallback. Respect base paths for project, root, and custom-domain hosting.

## Backend and infrastructure

### King Auth: identity and sessions

- Use `@jacobuid/king-auth` from the sister repository's `sdk` branch, not `main`.
  Do not add another auth provider or duplicate password/session storage.
- Browser endpoint: `https://kingauth.app/api/browser`; override with
  `VITE_KING_AUTH_API_URL`. No frontend client secret is required.
- Mount `AuthProvider` at the root. Verify sessions before showing private content;
  handle loading, anonymous/revoked sessions, and service failures explicitly.
- Use SDK-managed storage: sessionStorage by default, localStorage when remembered.
- Profile must offer Logout and Account. Account opens King Auth's native
  `Account` controls in a shadcn modal, styled to match the site; retain its
  email/password changes and session/device management.
- The frontend obtains short-lived API passes with `useAuth().getAccessToken()`.
  The SDK caches and renews them on demand using its remembered browser session.
  The Worker uses `createKingAuthVerifier({ verification: 'access-pass', ... })`
  to verify signatures, audience, and expiry locally. Set `WEB_ORIGIN` to the exact
  frontend origin, without its project path. Never send an opaque `getToken()`
  credential to this API. Revocation can take up to 30 minutes to reach the API;
  passes never outlive the underlying session deadline.
- If adopting access passes, update both ends together and document revocation
  behavior. Never mix token/verification modes or trust saved browser state alone.

### Cloudflare: API and data

- API: `services/api/src/index.ts`; bindings: `services/api/wrangler.jsonc`.
- Access D1 only through server/Worker code. KV is not configured.
- Key user-owned records by King Auth user ID; verify identity and enforce
  ownership/permissions on every private operation. Deny access on verifier errors.
- Use parameterized SQL and uncached private responses. Add schema changes as new
  files in `services/api/migrations`; do not rewrite deployed migrations.
- Store runtime credentials in Worker secrets, not public configuration.

### Backblaze B2: storage

- Keep binary files in private B2 buckets; keep metadata, ownership, and object
  keys in D1. Authorize and validate keys before issuing short-lived signed URLs.
- Current API supports signed downloads. Uploads require Worker authorization,
  ownership/key/type/size validation, scoped URLs, and appropriate key/CORS limits.
- `scripts/provision-b2.mjs` manages buckets/runtime keys. Separate bootstrap and
  runtime credentials; grant only capabilities required by implemented operations.

### Pulumi and deployment

- `infrastructure/pulumi` currently manages D1; scripts also provision B2/Workers.
- Derive resource names from project configuration. For infrastructure changes,
  update the owning Pulumi definition/script, Wrangler bindings, and workflows in
  `.github/workflows`. Do not deploy/provision merely to validate an edit.

## Configuration references

- Auth contract: `../king-auth/packages/king-auth/README.md` and SDK source;
  fallback: installed package or `https://github.com/jacobuid/king-auth`.
- Frontend variables: `apps/web/.env.example` and ignored `.env.local` beside it.
- Deployment setup: `scripts/configure-deployment.mjs`, `.github/workflows`.
- Bootstrap secrets: `.env.bootstrap.example`, `scripts/bootstrap-secrets.ps1`.
- Local values inventory: `../.env.values`
  (`C:/Users/jacob/Code/.env.values`). Reference the relevant source section;
  examples and duplicate names are included. Do not load it wholesale as an env
  file, copy it into the repo, or print secrets. It may not exist elsewhere.

Consult source before guessing contracts or values. Obtain missing values from
service accounts/deployment outputs. Never commit populated env files, log secrets,
or put tokens in URLs. All `VITE_*` values are public.

## Local development and validation

- Node.js 24+, Git, npm workspaces. Run `npm ci`, then `npm run dev`.
- Backend: `npm run api`; configure local Wrangler bindings/secrets and apply
  local D1 migrations before data-route testing. Do not use production data/secrets.
- Local Vite serves port 5173 and proxies `/api` to the hosted development Worker
  configured in `apps/web/app.config.js`. Its separate D1 database is managed by
  the Pulumi `dev` stack and `.github/workflows/api-dev.yml`. For optional local
  Wrangler, set `VITE_API_PROXY_TARGET=http://127.0.0.1:8787`. Use
  `useApi()` from `apps/web/src/hooks/use-api.js` for authenticated JSON requests;
  do not duplicate token, timeout, or error handling in features.
- Keep `package-lock.json` synchronized. In PowerShell use `npm.cmd`/`npx.cmd` if
  wrappers are blocked; do not change system execution policy.
- Simple visual edits: `npm run lint -w apps/web`; skip builds and browser tests
  unless the change introduces behavior or there is a specific concern to verify.
- Application/API behavior changes: `npm run check` (frontend build + API type check).
- Shared API helper: `npm run test:unit -w apps/web` (Node's test runner).
  Local proxy changes: `npm run test:proxy -w apps/web` (isolated upstream).
- Auth, routing, account, or critical journey changes:
  `npm run test:e2e -w apps/web`. From `apps/web`, install Chromium with
  `npx playwright install chromium`, or use `PLAYWRIGHT_CHANNEL=chrome`.
  Mock auth; preserve tests against static hosting without an SPA fallback.
- ESLint is configured in `eslint.config.mjs` for JavaScript, JSX, TypeScript,
  React, and Hooks. Run `npm run lint` for the repository or
  `npm run lint -w apps/web` for the frontend. Use `npm run lint:fix` for safe fixes.
- Vitest is not configured. Add dependencies and a documented script before using it;
  keep logic/hook tests meaningful.
- Run `git diff --check`. Documentation-only edits do not need a build.
- Resolve introduced failures; report checks run and specific blockers/skips.
  Review the diff for secrets/unrelated edits before finishing.

## Coding standards

### React

- Function components only: small, focused, and pure during render.
- Hooks belong at the top level of components/custom hooks, before conditional
  returns; never inside loops, conditions, or nested functions.
- Derive values during render; handle user actions in event handlers, not effects.
- Effects synchronize external systems. Use accurate dependencies and clean up
  subscriptions, listeners, timers, and persistent work; no pointless cleanup.
- Extract complex/reusable stateful logic into `useName` hooks. Colocate state;
  lift it only when shared.
- Memoize only demonstrated expensive work or required stable references.
- Use stable record IDs as keys for dynamic/reorderable lists, not array indexes.

### CSS/SCSS BEM

- Custom classes use `block__element--modifier`; hyphenate multiword names.
- Write full selectors: no `&__` or `&--` concatenation. `&:hover` is allowed.
- No chained elements: `.profile-card__icon`, not `.profile-card__title__icon`.
- Modifiers are additive and contain only overrides; keep selectors shallow.
- These naming rules exclude Tailwind, shadcn, and King Auth's supplied classes.

```jsx
<h2 className="profile-card__title profile-card__title--large">Account</h2>
```

```scss
.profile-card__title {
  font-size: 1rem;
}

.profile-card__title--large {
  font-size: 1.5rem;
}
```

### Readability and maintenance

- Aim for 80-100 character lines, except unsplittable strings. Never compress
  entire components/functions/stylesheets onto one line or write 20-class JSX
  strings. Use multiline props, readable `cn()` groups, variants, or BEM styles.
- Extract complex JSX/workflows into named components/helpers; avoid nested
  ternaries and opaque abstractions.
- Preserve unrelated user changes; keep edits within scope.
- Keep README human-facing: brief purpose and local run/build instructions.
  Update it when those change. Keep detailed rules here; document other setup
  changes in the appropriate env examples, workflows, or technical documentation.
