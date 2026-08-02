# AGENTS.md

This file is the repository-wide operating guide for coding agents working on Aurora Todo. It applies to the entire repository. A future nested `AGENTS.md` may add narrower instructions for its directory; the closest applicable file wins. Explicit user instructions override this file.

Keep this document high signal. Update it in the same change whenever an architectural decision, required command, test contract, or known trap changes. Do not turn it into a copy of the README or CONTRIBUTING guide.

## Start here

Read only the documents needed for the task:

- `README.md`: product, architecture, production build, deployment, and user-facing behavior.
- `CONTRIBUTING.md`: mandatory regression-test policy, verification matrix, and pull-request requirements.
- `SECURITY.md`: vulnerability reporting and security-sensitive changes.
- `SUPPORT.md`: correct issue/support channels.
- `GOVERNANCE.md`: maintainership and merge decisions.
- `CODE_OF_CONDUCT.md`: community behavior.

For implementation work, inspect the relevant source and tests before proposing a design. For bug fixes, reproduce the user-visible failure before changing code whenever practical.

## Repository at a glance

Aurora is a local-first, installable todo PWA. It has no account system, application server, remote database, analytics service, or required environment variables. Task data stays in the browser through IndexedDB.

Primary stack:

- React 19 and TypeScript 5.9
- Vite 8 and `vite-plugin-pwa`
- Mantine 9 with Radix Colors semantic tokens
- dnd-kit for pointer, touch, and keyboard sorting
- LocalForage for IndexedDB access
- React Hook Form and Zod, loaded only with the task dialog
- Vitest, React Testing Library, Playwright, Axe, and Lighthouse
- Node.js 22 or newer; npm 10 or newer

## Source map

- `src/app.tsx`: application shell, todo rendering, local React state, optimistic persistence, deletion animation, drag-and-drop, theme toggle, source/project links, and PWA install UI.
- `src/todos.ts`: pure todo model, persisted-record guard, seed data, search, filtering, sorting, patching, reordering, and progress calculations.
- `src/storage.ts`: IndexedDB repository boundary. It may depend on todo types and guards; pure todo logic must not depend on storage.
- `src/todo-draft.ts`: Zod form schema and draft normalization. This belongs to the lazy form path.
- `src/todo-form.tsx`: lazy-loaded creation form and button-based date picker.
- `src/pwa-install.ts`: standalone detection and platform-specific install guidance.
- `src/theme.ts`: Mantine theme, Radix semantic palette, stable component class names, and shared CSS tokens.
- `src/index.css`: global layout, responsive behavior, interaction states, accessibility media queries, and component styling.
- `src/main.tsx`: providers and delayed service-worker registration.
- `index.html`: font preloads, PWA metadata, and the pre-React color-scheme resolver.
- `scripts/build-source-archive.mjs`: deterministic downloadable source ZIP generator.
- `scripts/smoke.mjs`: production route, PWA asset, manifest, and source-archive contract checks.
- `scripts/lighthouse.mjs`: isolated production Lighthouse runner.
- `e2e/`: production-build browser contracts.

## Standard workflow

1. Inspect `git status`, the relevant source, its tests, and recent history.
2. Reproduce the bug or establish the current baseline.
3. Make the smallest coherent change. Do not mix unrelated cleanup into the task.
4. Add or update regression tests with the production code. A bug test should fail without the fix when practical.
5. Run focused checks while iterating.
6. Run formatting and the complete merge gate.
7. For UI, PWA, performance, or browser changes, inspect the minified production preview in the affected environments.
8. Review the final diff for accidental generated files, weakened assertions, stale comments, and undocumented decision changes.

Do not rewrite Git history, force-push, delete unrelated work, or commit generated reports. Commit only when the task or repository workflow calls for it.

## Commands

Install and start:

```bash
npm ci
npx playwright install --with-deps chromium firefox
npm run dev
```

Focused checks:

```bash
npm test
npm run typecheck
npm run lint
npm run test:browser
npm run test:lighthouse
```

Required before review:

```bash
npm run format
npm run verify:all
```

`npm run verify:all` is the complete local merge gate. It cleans generated output, checks formatting, runs all lint and architecture tools, type-checks, runs coverage, creates the production build and source archive, smoke-tests the build, and executes the browser matrix.

When dependencies or the lockfile change:

```bash
npm audit --audit-level=moderate
```

Production inspection:

```bash
npm run preview
```

`npm run preview` always rebuilds first. `npm run preview:dist` serves the existing `dist` and must only be used when the build is known to be current.

## Testing contract

Follow `CONTRIBUTING.md`; these are non-negotiable summaries:

- Every feature and bug fix needs appropriate automated regression coverage.
- Test user-visible contracts, not the implementation chosen to satisfy them.
- Pure logic belongs in `src/*.test.ts`.
- IndexedDB and persisted-data behavior belongs in storage tests.
- React state, forms, accessible names, and optimistic behavior belong in React Testing Library tests.
- Layout, focus, drag/touch, animation, overflow, PWA, offline, responsive, and cross-engine behavior belongs in Playwright.
- Accessibility-sensitive work needs targeted keyboard, contrast, reduced-motion, forced-colors, or text-scaling assertions when relevant.
- Performance-sensitive work needs a production browser budget and a Lighthouse comparison when relevant.
- Avoid arbitrary sleeps, broad snapshots, and assertions that merely mirror source code.
- Never weaken a regression threshold just to make a change pass. First determine whether the failure is a product regression, a stale test, or environmental contention.

The Playwright matrix intentionally uses one worker. Mobile drag tests measure long tasks; running browsers in parallel previously produced false failures from CPU contention. Do not increase the worker count without redesigning and revalidating those budgets.

## Production-build invariants

- Release only `npm run build` output.
- JavaScript and CSS must remain minified.
- Production source maps remain disabled.
- Browser, PWA, and performance tests run against `dist`, not the Vite development server.
- Do not edit `dist` manually or commit it.
- The task form, Mantine Dates CSS, React Hook Form, and Zod must remain lazy-loaded behind `TodoForm` unless measurements justify changing the boundary.
- Do not create a broad Mantine vendor chunk. An earlier manual grouping caused dialog-only code to be preloaded. Let Vite split Mantine naturally while retaining the small explicit React/forms/validation/storage/interactions groups in `vite.config.ts`.
- Service-worker registration is deferred until the page `load` event so it does not compete with first paint.
- Local variable fonts use Latin subsets, HTML preloads, and `font-display: swap`. Preserve CLS and verify typography before changing this.
- Lighthouse performance is noisy. Use repeated comparable production runs and report the range or median; do not claim an improvement from one favorable sample. `LIGHTHOUSE_STRICT=1` is only for an intentional all-category-100 gate.

## Data and state invariants

- Tasks are local-first and stored under the LocalForage `aurora-todo` / `tasks` store.
- Validate persisted data at the repository boundary with `parseTodos` before using it.
- Form validation stays in the lazy Zod path; do not move Zod into initial storage reads.
- Schema changes require an explicit compatibility or migration plan and tests for existing stored data.
- UI updates are optimistic. `App.persist` updates React state immediately, serializes IndexedDB writes through `writeQueue`, and only rolls back the latest failed version.
- Preserve write ordering. A naive fire-and-forget write can allow an older write to overwrite a newer UI state.
- Keep task transformations pure in `src/todos.ts`.
- Manual reordering is authoritative only when sort mode is `manual`; due and priority views disable drag handles.
- Search intentionally uses a small deterministic token/edit-distance matcher. Keep empty-token handling and typo boundaries covered.

Do not reintroduce React Query or Zustand for the current local-only state model without a measured need. Both were removed because they added startup work and abstraction without solving a current product requirement.

## UI and accessibility invariants

Accessibility is part of correctness, not polish.

- Preserve semantic roles, accessible names, keyboard operation, visible focus, touch target usability, readable contrast, reduced motion, forced colors, and 200% text scaling.
- Validate light and dark themes in Chromium and Firefox. Validate a narrow mobile Chromium viewport for layout changes.
- Use Radix Sand, Jade, Orange, Ruby, Amber, and Blue scales through `src/theme.ts`. Prefer semantic Aurora CSS variables over ad hoc component colors.
- Use stable application classes supplied by Mantine's Styles API. Do not target generated hash classes or long DOM ancestry selectors.
- Inputs have a structural `1px` border and a `1px` focus outline with no stacked shadow. This is deliberately pixel-based so it does not double at 200% root text sizing.
- Non-input interactive controls retain the shared `2px` keyboard-focus outline. Forced-colors mode uses system colors.
- The due-date control must remain button-based (`DatePickerInput`). A text-editable date input opens the phone keyboard and was intentionally removed.
- The theme icon and label must reflect the resolved theme on the first frame. Keep the inline resolver in `index.html`, Mantine `defaultColorScheme="auto"`, and `useComputedColorScheme(..., { getInitialValueInEffect: false })` aligned.
- Do not derive toggle state from Mantine's raw stored value because it may be `auto` while the OS is dark.
- Keep `theme-color`, `color-scheme`, `data-mantine-color-scheme`, and `data-resolved-color-scheme` synchronized.
- The “Your tasks” section label is intentionally 14px for readability.
- Preserve zero horizontal page overflow at narrow widths and during animation.

## Segmented-control geometry

The filter indicator is intentionally positioned by Mantine from real layout measurements.

- Root inset comes from the theme token `--mantine-spacing-xxs` (`0.25rem`).
- The root uses a negative-offset outline for its visual boundary, not a layout border.
- Do not hardcode or override the generated `transform` on the floating indicator.
- A layout border produced a `4.8px` transform at a 1.25 device scale because a nominal border resolved to a fractional CSS pixel and Mantine's measurement path rounded it inconsistently.
- The fractional-scale Playwright project exists specifically to protect this geometry.

## Drag-and-drop invariants

- dnd-kit owns transforms on the lightweight `.sortable-todo` wrapper.
- The Mantine card body is memoized separately so touch movement does not rerender the full card on every frame.
- Droppable rectangles are measured with `MeasuringStrategy.BeforeDragging`.
- Pointer activation requires an 8px movement to avoid accidental drags.
- Keyboard sorting uses `sortableKeyboardCoordinates` and must remain supported.
- The drag overlay uses `adjustScale={false}` and `dropAnimation={null}` to keep the grab point aligned and avoid expensive end animations.
- Persist the reordered list only when the drop completes.
- Keep transform ownership isolated. Do not apply an unrelated animation transform to the same node dnd-kit controls.

## Deletion animation invariants

Current deletion is deliberately imperative and compositor-friendly:

- The outer `.todo-item-transition` owns the exit animation; the inner sortable wrapper remains under dnd-kit.
- Start the Web Animations API call directly in the delete handler so React rendering does not delay visual feedback on phones.
- Normal motion is opacity plus a slight scale for 160ms.
- Reduced motion is an 80ms opacity-only fade.
- Persist/remove the todo only after the row is visually transparent.
- Keep the timeout fallback because animation completion can be suppressed in background tabs or test environments.
- Do not add positive horizontal translation. A prior 12px `translateX` expanded a 393px mobile document to 404px and flashed page scrollbars.
- Do not replace this with Motion `AnimatePresence`, list-wide layout projection, or synchronous `flushSync` without new profiling evidence. That design looked good but was measurably slow on phones and complicated transform ownership.

## Theme and palette decisions

- Radix Colors are the palette source of truth: Sand for neutral surfaces/text, Jade for focus/progress/success, Orange for primary action, Ruby for danger/high priority, Amber for medium priority, and Blue for informational/due-date states.
- Maintain semantic contrast in both themes rather than copying a light value into dark mode.
- Use `prefers-contrast: more` and `forced-colors: active` overrides for users who request them.
- The logo gradient is decorative branding and is the main exception to semantic palette tokens.

## PWA invariants

- The manifest identity remains stable: `id`, `scope`, and `start_url` are `/`; display mode is standalone.
- Keep 192px, 512px, maskable 512px, and Apple touch icons valid and smoke-tested.
- Chromium's `beforeinstallprompt` is progressive enhancement, not a cross-browser standard.
- When no native prompt is exposed, show truthful platform guidance.
- Desktop Firefox does not currently provide native manifest-based PWA installation; do not simulate success or claim otherwise.
- Hide the install action in standalone mode and after `appinstalled`.
- Offline navigation and app shell behavior must continue to work after one successful online load.
- Never precache `aurora-todo-source.zip`; it includes Git history and is intentionally downloaded only on demand.
- Firefox treats an `<a download>` click as a navigation while a service worker controls the page. Keep `/aurora-todo-source.zip` in `navigateFallbackDenylist`; otherwise Workbox saves `index.html` under a `.zip` filename. The controlled-download regression in `e2e/pwa.spec.ts` protects this.

## Source-archive invariants

`npm run build` creates `public/aurora-todo-source.zip` before Vite copies it into `dist`.

- The ZIP is deterministic for identical repository contents: sorted paths and fixed timestamps.
- It includes project source, tests, configuration, community files, and the complete `.git` directory/history.
- It excludes dependencies, build output, coverage, reports, existing ZIPs, local files, environment files, npm/yarn credentials, PEM files, and keys.
- It must remain excluded from the service-worker precache.
- The generated ZIP is ignored and must not be committed.
- For a release, commit first and rebuild afterward so the embedded repository `HEAD` matches the delivered revision and extracts cleanly.
- When adding a critical repository file, add it to `scripts/smoke.mjs` required archive entries. `AGENTS.md` is one of those critical files.

## Historical decisions and abandoned approaches

Use this ledger before revisiting an old-looking choice.

| Area              | Current decision                                              | Superseded or rejected approach                                               | Why                                                                                                                      |
| ----------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| State             | Native React state plus refs and serialized repository writes | React Query and Zustand                                                       | Removed initial JavaScript and main-thread work; the app has one local data source and no server cache.                  |
| Search            | Small deterministic matcher in `src/todos.ts`                 | Fuse.js                                                                       | Preserved typo tolerance with less startup code and deterministic boundaries.                                            |
| Stored validation | Lightweight typed guard                                       | Eager Zod parsing for IndexedDB                                               | Kept validation at the boundary without pulling Zod into startup; Zod remains appropriate for the lazy form.             |
| Task form         | `React.lazy` boundary                                         | Eager form/date imports                                                       | Calendar, form, dates CSS, and validation were a large avoidable startup cost.                                           |
| Date input        | Button-based `DatePickerInput`                                | Text-editable `DateInput`                                                     | Focusing the old control opened mobile keyboards.                                                                        |
| Delete exit       | Direct Web Animations API on outer row                        | Motion `AnimatePresence` with `popLayout`, layout projection, and `flushSync` | The Motion version introduced phone lag and broader list work.                                                           |
| Delete transform  | Fade plus scale                                               | 12px right translation                                                        | The translation caused transient horizontal overflow and scrollbar flashes.                                              |
| Drag rendering    | Transform wrapper plus memoized card and overlay              | Transforming/rerendering the full Mantine row                                 | The separated ownership fixed mobile grab alignment and reduced drag work.                                               |
| Theme state       | Pre-paint HTML resolution plus computed Mantine scheme        | Default light icon/internal state until React effect                          | The old path flashed or mislabeled first-load OS dark mode.                                                              |
| Palette           | Radix semantic scales                                         | Ad hoc dark colors and broad `color-mix()` choices                            | Standardized reusable roles and improved dark-theme contrast.                                                            |
| Segmented control | Tokenized padding plus non-layout outline                     | Root border and hardcoded indicator transform                                 | Borders introduced fractional-scale measurement drift; transform overrides fight Mantine.                                |
| Focus             | 1px input border/outline, 2px other controls                  | Layered 2–5px input shadows and rem-scaled borders                            | The previous focused inputs looked heavy; rem borders doubled under 200% text scaling.                                   |
| Bundling          | Lazy feature boundary and natural Mantine splitting           | Broad manual Mantine vendor chunk                                             | The manual chunk caused lazy dialog code to preload.                                                                     |
| Service worker    | Register after page load                                      | Early startup registration                                                    | Deferred registration reduced competition with first paint.                                                              |
| Fonts             | Local Latin variable fonts, preload, `font-display: swap`     | Blocking or late font discovery                                               | Improved first paint while preserving zero CLS.                                                                          |
| Browser tests     | One Playwright worker                                         | Two parallel workers                                                          | Parallel browsers contaminated mobile long-task measurements and produced false drag failures.                           |
| UI validation     | Playwright production tests                                   | A standalone visual-check script and committed screenshots                    | Browser contracts are reproducible, cross-engine, and avoid stale binary artifacts.                                      |
| Lighthouse        | Report scores; compare repeated runs                          | Treating one run or universal 100 as a stable performance truth               | CPU scheduling causes meaningful TBT variance. Strict mode remains opt-in.                                               |
| Source ZIP        | Includes `.git`, downloaded on demand                         | Source-only archive or PWA precache                                           | Maintainers requested reproducible history; caching the multi-megabyte ZIP during installation wastes install bandwidth. |

Relevant history for archaeology:

- `b797c8c`: mobile drag alignment and sorting coverage.
- `ad3e597` then `bdbc525`: drag/performance experimentation followed by restoration of the polished surface with isolated optimization.
- `d1fc5ca`: Motion-based deletion animation; superseded by `c4634db`.
- `c4634db`: mobile interaction and startup simplification, lazy form, lighter state/search paths, direct deletion animation.
- `ff710c7`: removed deletion translation after mobile overflow reproduction.
- `6debe12`: Radix semantic themes, pre-paint scheme resolution, Firefox and accessibility matrix.
- `2501e46`: stable Mantine classes and fractional-scale segmented-control geometry.
- `ec5318f`: project links and deterministic source archive.
- `2294598`: installable PWA and slim input focus treatment.
- `d45c890`: complete Git history added to the source archive and excluded from precache.
- `49c1db8`: contribution, security, support, governance, and issue/PR policies.

## Operational traps

- `npm run verify` starts the smoke preview on port 4173. Ensure that port is not occupied by an older preview, or the check can observe stale output. Stop only the exact process you own; never use broad `pkill -f` patterns in a shared environment.
- Playwright uses port 4180 with `strictPort` and does not reuse an existing server.
- Lighthouse allocates a free port automatically.
- Short animations can finish before a post-click locator observes them. Install lifecycle observers before triggering the action or hold a direct element reference, as the deletion regression tests do.
- jsdom does not execute CSS or Web Animations like a real browser. Use unit tests for control flow and Playwright for visual timing/layout behavior.
- Do not assume optional shell utilities are installed. Prefer repository scripts and standard Node/npm commands; use portable fallbacks when tools such as `rg` are absent.
- Do not report success from a stale build, a server started on a different port, an interrupted command, or a retry that still failed.

## Security and privacy

- Do not add telemetry, remote persistence, accounts, or network calls without explicit product approval and security/privacy review.
- Never place secrets, credentials, user data, private keys, `.env` files, or authenticated package-manager configuration in the repository or source archive.
- Treat IndexedDB content as untrusted input and validate at the boundary.
- External links opened in a new tab must retain `noopener noreferrer`.
- Follow `SECURITY.md` for vulnerability work; do not publish exploit details in a public issue.

## Documentation maintenance

- `README.md` describes the product and human setup.
- `CONTRIBUTING.md` owns contribution policy and the full test matrix.
- `AGENTS.md` owns agent-specific navigation, invariants, landmines, and decision history.
- Avoid duplicating long sections across these files. Link to the source of truth and keep commands synchronized with `package.json` and CI.
- When a recurring mistake appears in review, prefer encoding it in a test, lint, or script; document it here when the reason is not obvious from the enforcement.
