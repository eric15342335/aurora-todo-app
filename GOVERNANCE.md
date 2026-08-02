# Governance

## Project leadership

Aurora is currently maintained by `@eric15342335`, who is responsible for project direction, releases, repository administration, security coordination, and final merge decisions.

## Roles

- **Users** evaluate the project, report defects, and propose improvements.
- **Contributors** submit documentation, tests, code, design, and issue triage.
- **Reviewers** provide technically grounded feedback and verify that changes meet project standards.
- **Maintainers** set direction, manage releases and security, review permissions, enforce community policies, and decide what is merged.

A person may hold more than one role.

## Decision-making

Routine changes are decided through issues and pull-request review. Decisions prioritize user value, correctness, regression coverage, accessibility, security, cross-browser behavior, performance, maintainability, and consistency with the local-first architecture.

The maintainer seeks consensus when practical but retains final responsibility for accepting, requesting changes to, postponing, or declining a proposal. Significant architectural or product changes should be discussed publicly before implementation unless security requires private coordination.

## Merge policy

Changes should arrive through pull requests, pass required automated checks, include appropriate regression coverage, and receive maintainer approval. Independent review is encouraged whenever another qualified reviewer is available, especially for security, release, persistence, and workflow changes.

Direct changes to the default branch should be limited to exceptional repository recovery or urgent security situations. Any emergency change should receive retrospective review and missing regression coverage as soon as practical.

## Repository permissions

Write, triage, release, and administrative permissions are granted manually and follow least privilege. A contributor's history of constructive participation, technical judgment, security awareness, reliability, and compliance with community policies is considered before permissions are expanded. Permissions may be reduced when they are no longer needed or when project safety requires it.

## Changes to governance

Governance changes are made through a pull request and should explain the motivation, affected responsibilities, and transition plan. If maintainership changes, this file and `CODEOWNERS` should be updated in the same change.
