## Summary

<!-- Explain the user problem and the solution. Keep the change focused. -->

## Related issue

<!-- Use "Closes #123" when applicable. -->

## Regression coverage

<!-- Name the tests added or updated. A bug fix should include a test that fails without the fix whenever practical. -->

- [ ] New or changed behavior has automated regression coverage.
- [ ] The tests assert user-visible behavior at the appropriate layer.
- [ ] Any missing automated coverage is explained below.

## Verification

<!-- Mark an item N/A only when it genuinely does not apply, and explain why. -->

- [ ] `npm run verify:all`
- [ ] `npm run test:lighthouse` for UI, performance, accessibility, SEO, PWA, service-worker, or asset-loading changes
- [ ] `npm audit --audit-level=moderate` for dependency or lockfile changes
- [ ] Relevant production-preview checks were completed in Chromium and Firefox

## Accessibility and browser impact

<!-- Describe keyboard, screen-reader semantics, focus, contrast, themes, motion, mobile, forced-colors, text-scaling, offline, or installed-mode checks that apply. -->

## Visual evidence

<!-- Add before/after screenshots or recordings for visible changes. Remove this section when not applicable. -->

## Risks and follow-up

<!-- Note storage migrations, compatibility concerns, performance changes, security implications, or deferred work. -->

## Final checklist

- [ ] The production code, tests, and documentation are included in the same pull request.
- [ ] No generated reports, build output, credentials, private data, or unrelated formatting changes are committed.
- [ ] The pull request is small enough to review and its description states what changed and why.
