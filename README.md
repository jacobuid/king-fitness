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

Customize the app name, logo, description, button color, and backend address in
`apps/web/app.config.js`. The appearance menu supports light, dark, and system
mode and remembers your choice.

To override the default settings, copy `apps/web/.env.example` to
`apps/web/.env.local` and update the values you need. The frontend does not
require the optional backend to run.

To start the optional backend in a separate terminal:

```sh
npm run api
```

The website runs at `http://localhost:5173`; `/api` requests are forwarded to the
local Worker on port `8787`. Before using database routes, initialize local D1:

```sh
npx wrangler d1 migrations apply DB --local --config services/api/wrangler.jsonc
```

## Build

```sh
npm run build
```

The production website is generated in `apps/web/dist`.

To build the frontend and type-check the backend:

```sh
npm run check
```

On Windows PowerShell, use `npm.cmd` if `npm` is blocked by execution policy.
