# Invoicer

A local-first, mobile-first invoice maker. No login, no server: everything stays in your browser, and the app works offline.

The invoice sheet on screen is the editor, and it is exactly what gets exported to PDF. On a phone the app saves a PDF file itself; on a computer it uses the print view.

Live at **https://invoicer.shujau.dev** (once deployed).

## Getting started

Requires Node.js 22.12 or later.

```sh
npm install
npx playwright install chromium   # once, for the end-to-end tests
npm run dev
```

## Commands

| Command             | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Start the dev server                            |
| `npm run build`     | Typecheck, then build for production to `dist/` |
| `npm run typecheck` | Type-check with `vue-tsc`                       |
| `npm run lint`      | Lint with ESLint (includes the layering rules)  |
| `npm run format`    | Format with Prettier                            |
| `npm run test`      | Unit tests (Vitest)                             |
| `npm run e2e`       | End-to-end tests (Playwright), phone size first |

## Stack

Vue 3 + TypeScript, Tailwind CSS v4, Pinia, Vite. Fonts are self-hosted (Inter, Source Serif 4). See [PLAN.md](PLAN.md) §3 for the full list.

## Project docs

- [PLAN.md](PLAN.md): scope, decisions, data model and phases. The source of truth.
- [CLAUDE.md](CLAUDE.md): working rules for code, architecture and testing.
