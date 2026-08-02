# Aurora Todo

A local-first, installable task manager built as a compact showcase of library composition over reinvention.

## Stack

React 19, Vite 8, TypeScript, Mantine, TanStack Query, Zustand, Zod, React Hook Form, localForage, dnd-kit, Motion, Fuse.js, Immer, dayjs, nanoid, Tabler Icons, and Vite PWA/Workbox.

## Features

- Schema-validated creation, persistent CRUD, optimistic updates, and recovery on write failure
- Fuzzy search, completion filters, priority/due/manual sorting, drag-and-drop ordering, and keyboard shortcuts
- Responsive light/dark interface, animated cards, due-state badges, progress analytics, and offline installation
- Unit, component, persistence, and automated WCAG accessibility tests

## Commands

```sh
npm run dev
npm run verify
npm run preview
```

`verify` cleans generated output and runs strict TypeScript, coverage-gated Vitest, ESLint, Oxlint, Stylelint, cspell, dependency-cruiser, Madge, Knip, Prettier/Biome checks, and the production PWA build.

## Container

```sh
docker build -t aurora-todo .
docker run --rm -p 8080:80 aurora-todo
```
