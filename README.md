# Aurora Todo

Aurora is a local-first task manager that runs entirely in the browser. It supports priorities, due dates, tags, fuzzy search, filtering, drag-and-drop ordering, offline use, and installation as a progressive web app.

Task data is stored in the browser with IndexedDB. The application does not require an account, API server, database, or environment variables.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

The repository includes an `.nvmrc` file for Node version managers.

## Install and run

Clone or download the repository, then run:

```bash
cd aurora-todo
npm ci
npm run dev
```

Vite prints the local development URL after startup.

## Production build

```bash
npm run build
npm run preview
```

The optimized static application is written to `dist/`. The preview command serves that directory locally and is intended for verification, not production hosting.

## Quality checks

Run the complete non-browser verification suite:

```bash
npm run verify
```

This checks formatting, lint rules, spelling, dependency boundaries, circular dependencies, unused code, TypeScript, unit tests, coverage thresholds, the production build, and production routes.

The full browser regression suite requires Chromium:

```bash
npx playwright install --with-deps chromium
npm run test:browser
```

The Playwright suite covers desktop and mobile task workflows, persisted drag-and-drop ordering, mobile touch alignment, responsive layout, accessibility, offline reloads, and production route fallback.

The Playwright suite runs task creation, due-date regression, validation, persistence, completion, deletion, search, filters, sorting, keyboard drag ordering, theme persistence, accessibility, responsive layout, route fallback, and offline recovery in desktop and mobile Chromium projects. Failure traces, screenshots, and videos are written to ignored test-output directories.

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

The build generates the web app manifest and service worker. Serve the deployed site over HTTPS so browsers can enable installation and offline features.

## Data and resets

Tasks are scoped to the current browser profile and origin. Clearing site data removes the saved task list. Changing the deployment domain creates a separate browser storage origin.

## Contributing

1. Create a branch from the default branch.
2. Install dependencies with `npm ci`.
3. Make a focused change with tests for behavior that can regress.
4. Run `npm run verify`.
5. Run `npm run test:browser` for every user-interface or persistence change.
6. Open a pull request that explains the user-facing change and verification performed.

Do not commit `node_modules`, `dist`, coverage output, Playwright reports, browser traces, or local environment files.

## License

MIT. See [LICENSE](LICENSE).
