# Contributing to Aurora Todo

Thank you for helping improve Aurora. This document is the source of truth for proposing, implementing, testing, and reviewing changes.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Usage questions belong in [support channels](SUPPORT.md), and suspected vulnerabilities must follow the private process in [SECURITY.md](SECURITY.md).

## Before starting

- Search existing issues and pull requests before opening a duplicate.
- Use the bug report form for reproducible defects and the feature request form for product proposals.
- Discuss large changes before investing significant implementation time. Large changes include new persistence formats, new runtime dependencies, broad visual redesigns, service-worker behavior, build-system changes, or changes that alter browser support.
- Keep each pull request focused on one problem. Separate unrelated cleanup and refactoring.

## Development setup

Aurora requires Node.js 22 or newer and npm 10 or newer. The repository includes an `.nvmrc` file.

```bash
npm ci
npx playwright install --with-deps chromium firefox
npm run dev
```

Create a branch from the current default branch. Use a descriptive branch name such as `fix/mobile-delete-overflow` or `feature/task-export`.

Do not commit generated or local artifacts such as `node_modules`, `dist`, coverage output, Lighthouse reports, Playwright reports, traces, screenshots, videos, local environment files, or `public/aurora-todo-source.zip`.

## Engineering principles

Changes should preserve these project properties unless an approved proposal explicitly changes them:

- **Local first:** task data remains usable without an account or application server.
- **Accessible by default:** keyboard operation, clear focus, semantic controls, readable contrast, reduced motion, forced colors, text scaling, and screen-reader names are part of correctness.
- **Cross-browser:** behavior must remain reliable in current Chromium and Firefox environments, including a mobile Chromium viewport. Platform-specific PWA limitations must be represented honestly.
- **Production representative:** performance, PWA, and browser validation must use the minified production build, not the development server.
- **Portable and maintainable:** prefer standards, design tokens, stable component APIs, and measured behavior over generated-class selectors, magic values, browser-specific workarounds, or unnecessary dependencies.
- **Small and reviewable:** avoid speculative abstractions and unrelated rewrites.

## Regression-test policy

Automated regression coverage is required for feature work and bug fixes.

### New features

A feature must add or update tests that demonstrate its intended behavior, important edge cases, accessibility contract, and persistence or browser behavior where applicable.

### Bug fixes

A bug fix must include a regression test that reproduces the defect and would fail without the fix, whenever technically practical. The test should encode the user-visible failure rather than merely checking the implementation that happened to fix it.

If an automated regression test is genuinely impractical, explain why in the pull request and document the exact manual reproduction and verification steps. Lack of time is not sufficient justification.

### Choose the appropriate test layer

| Change                                                                                    | Expected coverage                                                                                                                      |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Pure task, search, validation, or transformation logic                                    | Vitest unit tests near the relevant module                                                                                             |
| IndexedDB repository or persisted-record behavior                                         | Storage unit/integration tests                                                                                                         |
| React interaction, validation, optimistic state, or accessible names                      | React Testing Library tests                                                                                                            |
| Browser layout, focus, drag and touch, PWA, offline, responsive, or cross-engine behavior | Playwright end-to-end tests                                                                                                            |
| Accessibility-sensitive UI                                                                | Automated accessibility checks plus targeted keyboard, contrast, forced-colors, reduced-motion, or text-scaling assertions as relevant |
| Performance-sensitive behavior                                                            | A stable browser regression budget and a production Lighthouse comparison when applicable                                              |

Good tests are deterministic, readable, and capable of failing for the behavior they protect. Avoid arbitrary sleeps, overly broad snapshots, implementation-only assertions, or weakening an existing budget to make a change pass. Prefer waiting for observable states and measuring the actual user-facing contract.

## Required checks after development

Run formatting before the full verification matrix:

```bash
npm run format
```

Before requesting review, every feature and bug fix must pass:

```bash
npm run verify:all
```

`verify:all` performs the repository's complete local merge gate:

- clean generated output;
- verify Prettier and Biome formatting;
- run ESLint and Oxlint with warnings denied;
- lint CSS with Stylelint;
- spell-check project text;
- check dependency architecture and circular imports;
- detect unused files, exports, and dependencies;
- run TypeScript project checks;
- run unit and integration tests with coverage thresholds;
- create the production-minified build and generated source archive;
- smoke-test production routes, PWA files, and archive contents;
- run the Playwright matrix in desktop Chromium, mobile Chromium, Firefox, forced colors, fractional scaling, PWA, offline, accessibility, and interaction environments.

Do not report a check as passing if it was skipped, interrupted, retried unsuccessfully, run against stale output, or run against the development server.

GitHub Actions repeats the static, browser, and Lighthouse checks for pushes and pull requests. A green CI run is required, but it does not replace accurate local verification or the regression-test policy.

### Additional checks by change type

For UI rendering, asset loading, performance, accessibility, SEO, service-worker, manifest, or PWA changes, also run:

```bash
npm run test:lighthouse
```

Record the scores and key metrics in the pull request. Lighthouse performance can vary with CPU scheduling, so compare repeated runs and explain material regressions rather than optimizing for one unusually favorable sample.

When dependencies or the lockfile change, also run:

```bash
npm audit --audit-level=moderate
```

Dependency additions must be justified in the pull request. Prefer the platform or an existing dependency when it can solve the problem clearly and safely.

### Manual review for user-interface changes

Automated checks are necessary but not always sufficient. Review relevant UI changes in the production preview:

```bash
npm run preview
```

Check the affected flow with keyboard and pointer input, light and dark themes, a narrow mobile viewport, and both Chromium and Firefox. Also inspect reduced motion, forced colors, 200% text size, offline behavior, or installed mode when the change can affect those environments. Confirm there are no console errors, unexpected page overflow, layout shifts, or inaccessible labels.

## Production-build policy

`npm run build` is the only supported release build. It creates minified JavaScript and CSS, omits production source maps, generates the PWA service worker and manifest, and prepares the downloadable source archive. Do not distribute a development-server build or manually edited `dist` output.

## Pull requests

A pull request should:

- explain the user problem and the chosen solution;
- link the relevant issue when one exists;
- describe regression tests added or changed;
- list the exact verification commands and results;
- include before-and-after screenshots or recordings for visible changes;
- call out accessibility, browser, storage, security, migration, and performance implications;
- remain small enough to review confidently;
- have a clean diff without generated reports or unrelated formatting churn.

Draft pull requests are welcome for early design feedback. Mark a pull request ready only after the required checks pass.

Maintainers may request additional tests or manual evidence when a change affects a previously fragile path. A passing test suite does not guarantee acceptance if the change weakens accessibility, security, performance, maintainability, or product coherence.

## Commit and licensing expectations

Write clear commits that describe what changed and why. By submitting a contribution, you confirm that you have the right to contribute it and agree that it is licensed under the project's [MIT License](LICENSE).

Do not include secrets, credentials, private user data, copyrighted assets without permission, or code copied from an incompatible license.

## Review and merge

The maintainer evaluates changes for correctness, regression coverage, accessibility, security, browser compatibility, performance, maintainability, and fit with the project direction. All required status checks must pass before merge. The maintainer may close proposals that are unsafe, out of scope, insufficiently tested, abandoned, or better solved outside the project.

See [GOVERNANCE.md](GOVERNANCE.md) for roles and decision-making.
