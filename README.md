# Aurora Todo

Aurora is a local-first task manager that runs entirely in the browser. It supports priorities, due dates, tags, fuzzy search, filtering, manual ordering, offline use, and installation as a progressive web app.

Task data is stored in IndexedDB. The application does not require an account, API server, database, external font service, or environment variables.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

The repository includes an `.nvmrc` file for Node version managers.

## Install and run

```bash
npm ci
npm run dev
```

Vite prints the local development URL after startup.

## Production build

```bash
npm run build
npm run preview
```

The optimized, minified static application is written to `dist/`. The task form, calendar, and validation code are loaded only when the dialog opens, and the build generates the installable service worker, manifest, and `aurora-todo-source.zip` download. The source archive contains the project code, configuration, and complete `.git` metadata and history while excluding dependencies, generated output, reports, and local secret files. `npm run preview` always rebuilds before serving `dist/`.

## PWA installation

Aurora ships a standards-based web app manifest, a generated offline service worker, 192px and 512px application icons, a dedicated maskable icon, and an Apple touch icon. The header install action uses Chromium's native installation prompt when it is available and otherwise shows platform-specific instructions.

Chrome, Edge, Opera, Samsung Internet, and other Chromium browsers can install Aurora from the native prompt or browser menu. Firefox for Android can install it from the Firefox menu. Safari on macOS supports Add to Dock, while browsers on current iOS and iPadOS versions install through Share > Add to Home Screen. Firefox for desktop does not provide native manifest-based PWA installation; the app explains that limitation and remains offline-capable in the browser.

## Architecture

The UI is built with React and Mantine, with Tabler icons and bundled Manrope and Source Serif 4 variable fonts. Light and dark semantic tokens are derived from the Radix Colors Sand, Jade, Orange, Ruby, Amber, and Blue scales, then exposed through Mantine's CSS variables resolver. An inline pre-paint theme resolver synchronizes the first frame with the saved preference or operating-system color scheme before React loads. Task and view state use focused React state, while persistence remains isolated behind the IndexedDB repository. The fonts are limited to the Latin subsets used by the interface and preloaded to minimize heading swaps and cumulative layout shift.

Manual sorting remains on dnd-kit. To keep dragging responsive, each sortable item is a lightweight transform wrapper around a memoized Mantine card body, drop targets are measured before movement, and a small compositor-backed overlay follows the pointer or touch. The task data is persisted only when the drop completes, while dnd-kit keyboard sorting remains available.

Storage and validation remain separate from the UI. IndexedDB persistence is handled through LocalForage, persisted records use a lightweight typed guard, form input is validated with lazy-loaded Zod, and search uses a small deterministic typo-tolerant matcher.

## Quality checks

Run formatting, linting, architecture checks, TypeScript, coverage, the production build, and route smoke tests:

```bash
npm run verify
```

Install the pinned Chromium and Firefox revisions before browser checks:

```bash
npx playwright install --with-deps chromium firefox
```

Run the desktop Chromium, mobile Chromium, and Firefox accessibility regression matrix:

```bash
npm run test:browser
```

Run a production Lighthouse audit:

```bash
npm run test:lighthouse
```

The Lighthouse command starts an isolated preview on a free local port, writes `lighthouse-reports/report.json`, and prints the measured category scores. Set `LIGHTHOUSE_STRICT=1` when an exact 100 in every category is an intentional release requirement. The Playwright suite covers creation, due dates, validation, persistence, completion, deletion, search, filters, sorting, pointer and touch ordering, keyboard ordering, drag alignment and long-task bounds, font stability, pre-paint operating-system theme resolution, persisted theme state, light and dark WCAG checks, forced colors, visible focus, 200% text sizing, responsive layout, route fallback, installability diagnostics, native and fallback installation flows, and offline recovery.

After Chromium and Firefox are installed, run the static, unit, and browser checks with:

```bash
npm run verify:all
```

## Docker

Build and run the included Nginx image:

```bash
docker build -t aurora-todo .
docker run --rm -p 8080:80 aurora-todo
```

Open `http://localhost:8080`. The included Nginx configuration provides the single-page application fallback and immutable caching for generated assets.

## Deploy

Aurora can be deployed to any static host:

1. Run `npm ci`.
2. Run `npm run build`.
3. Publish the `dist/` directory.
4. Configure unknown routes to serve `index.html`.

Serve the deployed site over HTTPS so browsers can enable installation and offline features.

## Data and resets

Tasks are scoped to the current browser profile and origin. Clearing site data removes the saved task list. Changing the deployment domain creates a separate browser storage origin.

## Contributing

1. Create a branch from the default branch.
2. Install dependencies with `npm ci`.
3. Make a focused change with regression tests.
4. Install Chromium and Firefox, then run `npm run verify:all`.
5. Open a pull request that explains the user-facing change and verification performed.

Do not commit `node_modules`, `dist`, coverage output, Lighthouse reports, Playwright reports, browser traces, videos, screenshots, or local environment files.

## License

MIT. See [LICENSE](LICENSE).
