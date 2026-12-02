# Invoicer — Working Rules

Local-first, mobile-first invoice maker: Vue 3 + TypeScript + Tailwind CSS v4. No login, no backend. English only. The invoice sheet on screen is the editor and is what gets exported to PDF: a PDF file built by the app on phones, the print view on computers. Works offline. Deployed to GitHub Pages at `invoicer.shujau.dev` from `git@github.com:asadhshujau/invoicer.git`.

**[PLAN.md](PLAN.md) is the source of truth** for scope, decisions, data model and phases. Read it before starting work. If a task conflicts with the plan, stop and raise it; do not silently diverge. When a decision changes, update PLAN.md in the same commit.

## Commands

```
npm run dev         # dev server
npm run build       # typecheck + production build
npm run typecheck   # vue-tsc
npm run lint        # eslint
npm run format      # prettier
npm run test        # vitest
npm run e2e         # playwright (E2E_FIREFOX=1 adds Firefox where Playwright's build starts)
```

(Phase 0 creates these scripts. Keep this list accurate if any change.)

## Workflow

- Work through the phases in PLAN.md §7 in order. Do not start a phase before the previous one meets its "done when".
- Before every commit: `typecheck`, `lint` and `test` pass. Report failures as they are; never commit around them.
- Verify interface changes in a real browser, at phone width first. Anything that touches the sheet is also checked in Preview, in a saved PDF file and in the print view.
- Say plainly what could not be verified here. Saving, opening and sharing a PDF on a real Android phone can only be confirmed on a device; never report it as working from a desktop check.
- Commit at the end of each phase, and at sensible points within one, with a clear message. Never push unless asked. A push to `main` deploys the live site, so treat it as a release.
- Ask before adding any dependency that is not listed in PLAN.md §3.
- Stay in scope: no features from PLAN.md §9 ("Later") unless asked.
- **Do not add scope or reverse a confirmed decision on inference.** Build what was asked. If a new instruction seems to conflict with a decision in PLAN.md §2, or a requirement is being assumed from context (the user's country, device, industry), ask first, even when told to carry on if there are no questions.

## Product rules (never break these)

1. **No network at runtime.** No analytics, no CDN fonts or scripts, no remote images, no API calls, no live exchange rates. Everything is bundled and precached, so the app works offline.
2. **The last edited invoice is always restored** on load. Never render the sheet before stored data has loaded.
3. **Every change autosaves.** No save button, and no state that matters lives only in a component.
4. **What is on the sheet is what exports.** Preview, the saved PDF file and the print view all come from the one paged view (PLAN.md §5.5), so they can never differ. Controls, placeholders, hover outlines and empty optional fields never appear in it. Nothing appears in the PDF that is not on the sheet, and the other way round.
5. **PDF export never depends on a print view on phones.** On a phone the primary action builds a PDF file and saves it to the device (PLAN.md §4.7). On a computer the primary action is the print view. Sharing starts from a direct tap; where file sharing is not supported, show Save only, never a broken button.
6. **Logo controls are explicit buttons** for the seller's logo (the client has no logo): Add (reads "Replace" and replaces when a logo exists) and Remove (only shown when a logo exists). Signature follows the same pattern.
7. **Destructive actions are confirmed or undoable**: New invoice, import backup, delete line or payment, remove image.
8. **New invoice** follows PLAN.md §4.8 exactly, including the keep-details and keep-client checkboxes. The invoice number always advances.
9. **The sheet is always light.** Dark mode styles the app chrome only, never the sheet or the PDF.
10. **Currencies are MVR and USD, default MVR.** Switching currency never converts the typed numbers.
11. **GST follows PLAN.md §4.5.** Default 8%, with "No GST" as a first-class option. Prices are entered excluding GST. Service charge is off by default; when on, "Charge GST on service charge" defaults to on.
12. **The app accepts any invoice.** No GST field is required, nothing is validated against tax rules, and the GST checklist is a reminder that never blocks export. Do not describe the app as tax-compliant.
13. **Paid status is derived, never stored.** The PAID stamp shows exactly when the balance due is zero and the total is above zero.
14. **The app never reloads itself.** A new version waits for the user to accept the update prompt.
15. **English only.** No translation layer, no right-to-left handling, no extra script fonts.

## Architecture rules

- Layering is one-way: `components → stores → domain`, and `stores → storage`. See PLAN.md §5.1.
- `src/domain/` is pure TypeScript: no imports from `vue`, `pinia`, `src/storage`, and no DOM or browser storage APIs.
- Only `src/storage/` touches IndexedDB or localStorage. Components and composables never do.
- Components do not mutate the invoice directly; they call store actions.
- **Money:** integers in minor units only; quantities, percentages and exchange rates as scaled integers. All arithmetic lives in `src/domain/` (`money.ts`, `totals.ts`, `payments.ts`). No arithmetic on money in components or templates, and no `toFixed`. Format through the shared formatter.
- **`computeTotals(invoice)` is the only source of calculated numbers** on the sheet, following the order in PLAN.md §4.5.
- **GST rates and currencies are data**, defined once in `src/domain/gst.ts` and `src/domain/currency.ts`. Never hard-code 8%, 17%, "MVR" or "USD" in components.
- **All asset paths stay relative** (`base: './'`).
- Drag-and-drop goes through `useSortableRows`; every drag action has a keyboard equivalent.
- Page breaks are decided by `usePagination`, not by CSS page-break rules.
- The PDF and capture libraries are loaded on demand (dynamic import) when the export sheet opens, never in the initial bundle, and are included in the offline cache. Pages are captured one at a time to keep memory low on phones.
- **Stored data is a contract.** Any change to the `Invoice` shape bumps `schemaVersion`, adds a migration, and adds a test with a fixture of the old shape. Backup import goes through the same validation and migrations.
- Anything read from IndexedDB or a backup file is validated before it reaches the store.
- Images are stored as Blobs in the `assets` store. Revoke object URLs when done; delete Blobs that are no longer referenced.

## Code rules

- Vue: `<script setup lang="ts">` and the Composition API only. Typed props and emits. One component per file, PascalCase filenames.
- TypeScript: `strict`. No `any`, no non-null `!` on values that can really be absent, no `@ts-ignore` / `@ts-expect-error` without a comment saying why.
- Styling: Tailwind utilities in templates. Design tokens live in `@theme` in `src/styles/main.css`; use them instead of one-off colours, radii or shadows. Hand-written CSS only for tokens and print rules.
- **The sheet's page layout uses container queries, never viewport breakpoints** (`sm:`, `md:`…), so exported pages do not depend on screen size. Page geometry is in `mm`.
- The sheet takes its brand colour from the `--accent` CSS variable only.
- Editable fields on the sheet go through the shared components in `src/components/fields/` so screen and print behaviour stay consistent.
- Keep components small. Extract logic used in more than one place into a composable or a domain function.
- Comments explain why, not what. No commented-out code, no leftover `console.log`.

## Interface quality bar

- **Mobile-first.** An Android phone in Chrome is the primary device. Design and build the phone layout first, then widen it; check every change at phone width (360–430 px) before desktop, then tablet.
- On touch: targets at least 44 px, nothing that depends on hover, no sideways scrolling, text in inputs at least 16 px, the correct `inputmode` / `type` on every field, system bars respected, and the on-screen keyboard never covering the focused field.
- Primary actions on phones live in the bottom action bar, within thumb reach.
- Every control is reachable and usable by keyboard, has a visible focus state and an accessible name. Dialogs, popovers and menus use the Reka UI primitives.
- Contrast meets WCAG AA in light and dark themes.
- Animation is short (150–200 ms), purposeful, and switched off under `prefers-reduced-motion`.
- No silent failures: every error the user can cause or hit gets a clear, plain-language message with a next step.
- Wording: sentence case, plain words, short. Buttons say what they do ("Add logo", "Export PDF").

## Testing rules

- Every domain function has unit tests, including edge cases: rounding at .5, empty invoice, discount + service charge + GST together, GST on service charge on and off, mixed standard / zero-rated / exempt lines, over- and under-payment.
- Storage code is tested against `fake-indexeddb`, including restore-after-reload and migrations.
- End-to-end tests run at phone size first and cover the core journey: edit → reload → restored; add/replace/remove logo; partial payment → balance due; mark paid → stamp in the exported pages; Save PDF → a file with the right page count and size; new invoice with and without keeping details; app loads with the network off.
- A bug fix comes with a test that fails without the fix.
