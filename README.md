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

## Phase 5 trial: saving a PDF on an Android phone

A dev-only page at `/trial/` builds a PDF from a sample invoice page, so the capture library, resolution and file size can be settled on a real phone (PLAN.md §7). It is not part of the production build.

The phone must open it as `localhost`. Over the local network (`http://192.168…`) Chrome treats the page as insecure, so Share and install do not work. To get `localhost` on the phone, forward the port over USB:

1. On the phone: Settings → About phone → tap **Build number** seven times, then Settings → System → Developer options → turn on **USB debugging**. Connect the phone to the Mac with a cable and allow the prompt.
2. On the Mac: `npm run dev`, then open `chrome://inspect/#devices` in desktop Chrome. Under **Port forwarding**, add `5173` → `localhost:5173`, tick **Enable port forwarding**, and keep that tab open.
3. On the phone, in Chrome: open `http://localhost:5173/trial/`. The card at the top should say *Secure context: yes* and *File sharing: supported*.
4. For each library (start at 200 dpi, JPEG 92, then try 3 pages and 300 dpi): **Build PDF** → **Save to phone** → open the file from Downloads and zoom in → **Share** → send it in WhatsApp, Viber and Telegram. Try **Use my own logo** with a photo from the gallery.
5. In Chrome's menu choose **Add to home screen** / **Install app**, open the trial from the home screen (the card should say *installed app*), and repeat a Save and a Share.
6. **Copy results** and send them back, with notes on anything that looked wrong.

## Stack

Vue 3 + TypeScript, Tailwind CSS v4, Pinia, Vite. Fonts are self-hosted (Inter, Source Serif 4). See [PLAN.md](PLAN.md) §3 for the full list.

## Project docs

- [PLAN.md](PLAN.md): scope, decisions, data model and phases. The source of truth.
- [CLAUDE.md](CLAUDE.md): working rules for code, architecture and testing.
