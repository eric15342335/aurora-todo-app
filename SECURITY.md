# Security Policy

## Supported versions

Security fixes are applied to the current default branch and current production deployment. Historical source snapshots and older deployments are not maintained separately.

## Reporting a vulnerability

Please do not report a suspected vulnerability in a public issue, discussion, or pull request.

Use the repository's **Security** tab and choose **Report a vulnerability** to open a private GitHub security advisory. If private vulnerability reporting is not available, contact the maintainer through a private contact method published on the GitHub profile of `@eric15342335`.

Include, when available:

- the affected URL, commit, browser, and operating system;
- a concise description of the impact;
- reproducible steps or a minimal proof of concept;
- prerequisites and whether user interaction is required;
- suggested mitigations;
- whether the issue is already public or known to others.

Do not include real user data, credentials, destructive payloads, or unnecessary access to third-party systems.

## Response targets

The maintainer aims to acknowledge a report within 7 days, provide an initial assessment within 14 days, and send progress updates at least every 14 days while remediation is active. Complex or dependency-level issues may require more time. These are good-faith targets rather than guaranteed service levels.

## Coordinated disclosure

Please allow reasonable time to investigate, develop regression coverage, prepare a production fix, and notify affected users before public disclosure. The maintainer will coordinate a disclosure date with the reporter when the report is valid and materially affects users.

Validated fixes should include an automated regression test whenever practical and must pass the same production verification required for other changes. Security-sensitive changes may be developed privately until a fix is ready.

## Scope guidance

Reports involving cross-site scripting, unsafe URL handling, service-worker or cache poisoning, dependency compromise, data loss or corruption, unintended disclosure of locally stored tasks, installable-app integrity, or build and release supply-chain weaknesses are welcome.

General product bugs, accessibility issues, and performance problems should use the public bug report form unless disclosure would create a security risk.
