# Invoicer — Implementation Plan

**Status:** v1 released 2026-12-03 at `https://invoicer.shujau.dev`.
**Last updated:** 2026-12-03 (revision 27)
**Repository:** `git@github.com:asadhshujau/invoicer.git`
**Site:** `https://invoicer.shujau.dev` (GitHub Pages, DNS on Cloudflare)

A beautiful, local-first invoice maker. No login, no server. The invoice sheet on screen is the editor and is also exactly what gets exported to PDF.

Revision 27 changes: you tested the app on an **iPhone** on 2026-12-03 and it works, so iPhone testing is no longer in §9 (§1, §10).

Revision 26 changes: receipts, credit notes, debit notes and quotes are **not planned** for this app; you are keeping other document types for a separate product (2026-12-03). Removed from §9 and marked in §1.

Revision 25 changes: a **responsibility line** says the person making an invoice is responsible for it, and that the app's makers accept none for false or misleading invoices. It shows in a notice above the invoice that can be dismissed but comes back on every load, and permanently at the foot of the settings under **About Invoicer**. In the app only, never on the invoice, as you decided on 2026-12-03 (§2, §4.11).

Revision 24 changes: **saved items** and the **invoice list** are added after v1, as you decided on 2026-12-03. Saved items: an invoice's lines are saved automatically when a PDF is saved or printed; **Add saved item** beside Add line opens a searchable list; the backup includes them (§2, §4.13). The invoice list: every invoice is kept; **Invoices** in the top bar opens a list to open, duplicate or delete one (no router: a bottom sheet); the **backup holds every invoice** and an import adds only the ones not here yet (§2, §4.14). Because invoices are now kept, New no longer deletes the previous one, so its **Download a backup first** link is gone; New numbers from the newest invoice and skips numbers in use; Load example opens the sample as a new invoice; and Import backup adds instead of replacing (§4.8, §4.10, §5.3, §5.4).

Revision 23 changes: v1 is released. You confirmed on 2026-12-03 that everything checks out on the live site, on an Android phone (the installed app included) and in desktop Safari, Firefox and Edge, so Phase 10 is done and the acceptance checklist is fully ticked (§7, §8, §10). What remains is seeing the update toast after the next release (§10).

Revision 22 changes: Phase 10 built. How the update toast behaves: Update now saves first, and only the tab that asked reloads; other open tabs are told and offered Reload; the update waits if the invoice cannot be saved; no update checks run while the app is open (§4.9). The manifest, the icons and how they are made, what is precached, and the release workflow, which replaces the hand-run test build (§3, §5.6, §5.7). The acceptance checklist is ticked where it has been shown; what is left needs the release and a phone (§8, §10).

Revision 21 changes: Phase 9. **Delete line is Ctrl/Cmd+Shift+Backspace**, as you decided on 2026-12-03, because Ctrl/Cmd+Backspace already deletes text in a field (§4.10). `@types/sortablejs` and `@axe-core/playwright` approved as dev dependencies (§3). How lines are reordered: the grip, the press-and-hold on touch, the row menu's Move up and Move down, and what is read out (§4.1, §4.3). The keyboard shortcuts list in the computer's menu (§4.2, §4.10). How two open tabs keep each other up to date (§4.11, §5.3). The accessibility scan and the 24 px field minimum (§4.11). A note for a blank invoice in Preview and Save PDF (§4.1, §4.7). The undo after New, import and the example reports images it could not store again (§4.8). The cross-browser print pass in WebKit, and Firefox where it starts (§3). The sheet being edited on a computer now has the page's margins in mm (§5.5).

Revision 20 changes: Phase 8 records how the extras behave: the settings sections and the GST checklist's jump to a field (§4.5); where the theme choice sits and how dark mode avoids a flash (§4.1, §4.2, §4.10); what each template looks like and how the accent colour is checked (§4.10); the signature's place on the sheet and how it is drawn (§4.10, §5.5); how a backup is checked and imported, with confirmation and undo (§4.10, §5.3); and Load example (§4.10). Folder structure updated (§5.7).

Revision 19 changes: only the seller has a logo; the client's logo slot is removed, as you decided on 2026-12-03 (§1, §2, §4.3, §4.4, §4.8, §8). An invoice saved with a client logo opens without it, and the image is deleted.

Revision 18 changes: New gets a second checkbox, **Keep client details**, unticked by default, for another invoice to the same client. Payment terms are not carried over, as you confirmed (§2, §4.8).

Revision 17 changes: Phase 7 records what New resets that §4.8 does not list (payment terms, exchange rate, discount, title), that the undo lasts while its toast is showing, and how the previous record is deleted, including after a page that closed during the undo (§4.8, §5.3, §5.4). The **Download a backup first** link arrives with backup in Phase 8.

Revision 16 changes: Phase 5's hand check passed in Chrome on an Android phone; the installed-app part waits for Phase 10, where the manifest is built. The DNS record and the domain verification are done; the custom domain is set at the Phase 10 release (§5.6, §7, §10).

Revision 15 changes: the trial page is retired; the hand-run workflow now publishes the app's own build to `asadhshujau.github.io/invoicer/` for testing on a phone before the release (§5.6).

Revision 14 changes: Phase 6 records how payments appear on the page, what the phone's bottom bar shows for Mark as paid, and what Paid offers when the recorded payments settled the invoice (§4.1, §4.6).

Revision 13 changes: the Phase 5 trial on an Android phone chose `html2canvas-pro`, PNG page images at 200 dpi, and measured about 0.3 MB per page (§3, §4.7, §5.5). On a phone, Settings moves to the top bar (§4.1). Phase 5 records how the pages are measured and drawn, that untouched lines and empty parties are not printed, what happens to a part taller than a page, and that jsPDF's unused extras are left out of the build (§5.5, §5.7).

Revision 12 changes: the Phase 5 PDF trial page is published on its own to GitHub Pages at `asadhshujau.github.io/invoicer/trial/` by a workflow run by hand, so it can be tried on a phone without a cable. The app itself is not deployed until Phase 10 (§5.6, §7).

Revision 11 changes: Phase 4 records where the logo sits, how a file is checked, and when images are deleted from storage (§4.4, §5.3, §5.7).

Revision 10 changes: the invoice discount (D3) is built in Phase 8; it had no phase before (§7, §8).

Revision 9 changes: Phase 3 records how the editor behaves on a phone: Settings sits in the bottom bar until the export and payment actions arrive, the bar steps aside while the on-screen keyboard is up, and row actions live in a row menu (§4.1, §4.3). The sheet's layout steps are named (§5.5), the editor keeps typed values within `LIMITS` (§5.2), and the Lucide package is `@lucide/vue` (§3).

Revision 8 changes: Phase 2 records how startup treats a damaged record, one from a newer version, and storage that cannot be used; that a first visit stores nothing until the first change; and that writes are validated (§5.3).

Revision 7 changes: Phase 1 records the money rules it settled: non-negative amounts and limits, the Zero-rated and Exempt row values, overpayment, and numbering without trailing digits (§5.2).

Revision 6 changes: phones cannot rely on a print view, so **on a phone the app saves a PDF file itself**; the print view stays as the export on a computer (§4.7, §5.5).

Revision 5 changes: English only (all Dhivehi-related decisions removed). Android is the phone target; iPhone comes later. GST accepts any invoice; GST on service charge is a switch. Custom domain added.

---

## 1. Goals and non-goals

### Goals (v1)

- **Mobile-first.** The client will mostly use an Android phone, so the phone is the main experience and the desktop is the larger version of it.
- Create and edit **one invoice at a time**, directly on the invoice sheet. (After v1, every invoice is kept in a list, §4.14.)
- **Always restore the last edited invoice** when the app is opened again.
- **New invoice** clears the old data (with the option to keep the sender's business details).
- **The seller's logo** with explicit Add / Remove buttons.
- **Maldives GST** data on the invoice: TINs, "Tax Invoice" title, GST rate and amount, zero-rated and exempt lines. Optional, and never enforced.
- **MVR and USD**, defaulting to MVR.
- **Payments:** record partial payments, show the balance due, and stamp the invoice **PAID** when it is settled.
- **Export to PDF**, matching the sheet exactly: on a phone the app saves a PDF file straight to the device, with no print view needed; on a computer through the print view ("Save as PDF").
- **Works offline** and can be installed like an app, with no server.
- Everything stored in the browser. Nothing leaves the device.
- An interface that is intuitive, modern and polished, in light and dark mode.

### Non-goals (v1)

- Accounts, sync, sharing links, emailing invoices.
- An invoice list / history (designed for, not built — see §5.4; built after v1, §4.14).
- Saved client address book, product catalogue (built after v1 as saved clients and saved items, §4.12, §4.13).
- GST-inclusive price entry; more than one GST rate on a single invoice.
- Receipts, credit notes, debit notes, quotes. Not planned for this app at all: other document types belong to a separate product (decided 2026-12-03).
- Currencies other than MVR and USD.
- iPhone-specific testing and fixes. (*Checked by hand on an iPhone after v1, 2026-12-03: works.*)
- Any language other than English.

---

## 2. Decisions

### Confirmed with you

| Topic | Decision |
| --- | --- |
| PDF export | **On a computer:** browser print view, then "Save as PDF". **On a phone:** print is not available as a dependable option, so the app builds the PDF file itself and saves it to the phone in one tap (§4.7). Both produce the same pages. |
| Editing model | Edit directly on the invoice sheet. Settings live in a slim side panel. |
| New invoice | Confirm dialog with a **Keep my business details** checkbox, ticked by default, and a **Keep client details** checkbox, unticked by default, for another invoice to the same client. Payment terms are not carried over. |
| Currency | **MVR and USD only, default MVR.** |
| GST | **Default 8%, with a "No GST" option.** The app accepts any invoice: nothing about GST is enforced or blocks export. |
| Service charge | Optional, off by default. When on: 10%, with a **Charge GST on service charge** switch, on by default. |
| Hosting | **GitHub Pages at `invoicer.shujau.dev`**, deployed by a GitHub Actions workflow. |
| Primary device | **Android phone (Chrome).** Designed and tested phone-first in every phase. iPhone is dealt with later. |
| Language | **English only.** |
| Logos | **The seller's logo only.** The client has no logo: the person making the invoice should not have to find the client's. Decided 2026-12-03, replacing logos for both parties. |
| Extras in v1 | Accent colour + templates, backup file export/import, signature, dark mode, partial payments, drag-and-drop row reordering, offline / installable app. |
| Small extras in v1 | Auto-numbering, payment-terms presets, undo on destructive actions, keyboard shortcuts. |
| Saved clients | Added after v1 (2026-12-03). A client is **saved automatically when a PDF is saved or printed**; **Choose client** beside Bill to opens the list, to fill a client in or remove one; the **backup includes the list** (§4.12). |
| Responsibility line | Added after v1 (2026-12-03), since the app cannot tell how invoices are used. **Above the invoice**, in a notice that can be dismissed but **comes back on every load**, and **permanently at the foot of the settings** (About Invoicer). **Never on the invoice** or the PDF (§4.11). |
| Invoice list | Added after v1 (2026-12-03). **Every invoice is kept.** **Invoices** in the top bar (phone) and toolbar (computer) opens a list in a bottom sheet, to open, duplicate or delete one; no router or new dependency. The **backup holds every invoice**; importing adds the ones not here yet and never overwrites (§4.14). |
| Saved items | Added after v1 (2026-12-03). An invoice's lines are **saved automatically when a PDF is saved or printed**; **Add saved item** beside Add line opens a list with a search box, to add one as a line or remove one; the **backup includes the list** (§4.13). |

### My defaults — say the word if you want any changed

| # | Topic | Default | Why |
| --- | --- | --- | --- |
| D1 | Storage | **IndexedDB** for invoices and images, **localStorage** only for the theme preference | Logos and signatures are binary and can exceed localStorage's ~5 MB limit; IndexedDB stores them as Blobs, and an `invoices` store makes multi-invoice a small step later. Theme lives in localStorage because it must be read synchronously before first paint to avoid a flash. |
| D2 | Price entry | Prices are entered **excluding GST**; GST is added in the totals | Matches the "value excluding GST + GST + total" layout of a tax invoice. |
| D3 | Discount | One optional invoice-level discount, percentage or fixed amount, applied before service charge and GST | |
| D4 | USD invoices | Optional "Show MVR equivalent" with a hand-entered exchange rate, off by default | GST is reported in MVR, so some businesses show it. No live rates: the app makes no network requests. |
| D5 | Page size | A4 by default, US Letter as an option | |
| D6 | Package manager | npm | Already installed. |
| D7 | Browser support | **Chrome on Android first**, current and previous major version. Then desktop Chrome, Edge, Safari and Firefox. | |
| D8 | Drag-and-drop | SortableJS behind a small composable | Mature, touch-friendly, no framework lock-in. |
| D9 | Offline | `vite-plugin-pwa` (service worker + web app manifest) | Runs entirely in the browser; GitHub Pages provides the HTTPS it needs. |
| D10 | How the phone PDF is made | Each page of the invoice is captured as a high-resolution image and placed in a PDF | Keeps a single layout, so the PDF always matches the sheet in every template. The alternative, drawing the invoice a second time with a PDF library, gives selectable text but means maintaining every template twice. The cost of the chosen approach is in §4.7. |
| D11 | Share button | After the PDF is built on a phone, a **Share** button sits next to **Save**, opening Android's share sheet (WhatsApp, Viber, Telegram, email) | You asked for the PDF to be forwardable; this uses a built-in browser feature and adds no dependency. Easy to drop if you only want Save. |

---

## 3. Tech stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Build | Vite | Latest stable at scaffold time. `base: './'` keeps all paths relative. |
| Framework | Vue 3, `<script setup lang="ts">`, Composition API | |
| Language | TypeScript, `strict` + `noUncheckedIndexedAccess` | Pinned to 6.0.x: typescript-eslint does not support TypeScript 7 yet. |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` | Tokens in `@theme`; `print:` variant and container queries are built in. |
| State | Pinia | One store for the current invoice. |
| IndexedDB | `idb` | Tiny promise wrapper. |
| Validation | `valibot` | Validates backup files and stored records before they reach the store. |
| Accessible primitives | Reka UI (headless) | Dialog, Popover, Switch, Tooltip, Toast, Menu. Styled by us. |
| Drag and drop | `sortablejs` | Wrapped in `useSortableRows`. Its types, `@types/sortablejs`, approved 2026-12-03 (dev only). |
| Offline | `vite-plugin-pwa` | Precaches the whole app; update prompt instead of silent reload. Dev only: it brings Workbox, whose small runtime is part of the build. The app's icons are drawn from the favicon by a script with Playwright's Chromium, so no icon generator is needed. |
| PDF file (phones) | `jspdf` plus `html2canvas-pro` | `html2canvas-pro` was chosen in the Phase 5 trial (2026-12-02): it saved, opened and shared correctly in Chrome on Android and from the installed app. `modern-screenshot` also worked but was not needed. Both libraries are loaded only when exporting. |
| Sharing | Web Share API (built into the browser) | No dependency. |
| Icons | Lucide (`@lucide/vue`) | `lucide-vue-next` is deprecated in favour of `@lucide/vue`, the same project's Vue package. |
| Fonts | Self-hosted via Fontsource: Inter Variable, plus Source Serif 4 Variable for the Classic template | No CDN: works offline and makes no third-party requests. |
| Unit tests | Vitest, `@vue/test-utils`, `fake-indexeddb`, `jsdom` | `jsdom` is the DOM for component tests. Domain tests run without one. |
| End-to-end tests | Playwright | Phone-sized runs first, checks on the saved PDF file (page count, page size), print-media checks and an offline check. The cross-browser pass runs the print layout and the editor's essentials in WebKit (Safari's engine) too, and in Firefox with `E2E_FIREFOX=1` (Playwright's Firefox does not start on macOS 27 here). The engines are Playwright's own downloads, not packages. |
| Quality | ESLint (flat config: `@eslint/js`, `typescript-eslint`, `eslint-plugin-vue`, `eslint-config-prettier`), Prettier + Tailwind plugin, `vue-tsc`, `@types/node`, `@axe-core/playwright` | The ESLint config also enforces the layering rules in §5.1. `@eslint/js`, `eslint-config-prettier`, `jsdom` and `@types/node` approved 2026-12-02 (dev only). `@axe-core/playwright` runs the accessibility scan in the end-to-end tests; approved 2026-12-03 (dev only). |
| Deploy | GitHub Actions → GitHub Pages | Runs typecheck, lint, tests and build before deploying. |

No router (single screen) and no backend. Any dependency not in this table needs your approval first.

---

## 4. Product design

### 4.1 On a phone (the primary experience)

```
┌─────────────────────────┐
│ Invoicer  ● Saved   [⋯] │  slim top bar
├─────────────────────────┤
│ [logo]      TAX INVOICE │
│ No. INV-001   2 Dec 2026│
│ From                    │
│  Business name          │
│  Address · TIN          │
│ Bill to                 │
│  Client name            │
│  Address · TIN          │
│ ┌─────────────────────┐ │
│ │Website design     ⋯ │ │  each line is a card
│ │Five pages         ⠿ │ │
│ │2 × 1,500.00 3,000.00│ │
│ └─────────────────────┘ │
│ [ + Add line ]          │
│ Subtotal       3,000.00 │
│ GST 8%           240.00 │
│ Total (MVR)    3,240.00 │
├─────────────────────────┤
│ [Edit|Preview] [Paid] [Save PDF]   │  bottom bar, thumb reach
└─────────────────────────┘
```

- **One column, no sideways scrolling, no pinching.** The sheet reflows for editing; line items become cards instead of a cramped table.
- **Bottom action bar** within thumb reach: Edit / Preview switch, Mark as paid, and the primary **Save PDF**, which saves the invoice to the phone as a PDF file without going through any print screen (§4.7). New and the less-used actions sit in the top-bar menu.
- On a phone the bar's paid control reads **Paid**, under an empty circle that fills with a tick once the invoice is paid, like a checkbox, so Edit / Preview, Paid and Save PDF fit side by side at 360 px. Its accessible name is "Mark as paid". On a computer the toolbar button reads **Mark as paid**.
- **Settings** sits in the top bar on a phone, as an icon button next to the menu (⋯), so the bottom bar keeps Preview, Mark as paid and Save PDF.
- **Theme** (Match system, Light, Dark) is in the top-bar menu (⋯) on a phone, below backup and the example; a computer has it in the toolbar.
- The bar **steps aside while the on-screen keyboard is up** (a text field has focus and the page has shrunk), so it never sits between the keyboard and the field. Focus alone is not the signal: on Android, Back closes the keyboard but leaves focus in the field.
- **Preview** shows the real page, scaled to fit the screen, as it will export. Editing happens in the comfortable reflowed view; Preview is the proof. For an invoice with neither party nor any line filled in, a note above the page says nothing is filled in yet, with a link back to Edit.
- **Settings** open as a bottom sheet that can be swiped away.
- **Touch targets** are at least 44 px. Row actions that appear on hover on desktop are always visible, or one tap away, on touch.
- **The right keyboard for each field:** numeric keypad with decimal point for quantities and prices, email and phone keyboards where relevant. Text in fields is at least 16 px.
- **The on-screen keyboard never hides the field** being edited.
- **Logos and signature from the phone:** Add logo offers the gallery or camera; the signature is drawn with a finger.
- **Drag to reorder** works by touch, with a press-and-hold on the grip (200 ms) so it never fights with scrolling: a quick swipe on the grip scrolls. The grip is 44 px, at the right of each line's card under its menu (⋯), so the description keeps the card's width at 360 px; in the table layout of a wider sheet it sits at the start of the row. The row menu's **Move up** and **Move down** do the same without dragging, which is also the way with a screen reader.
- **System bars** (status bar, gesture bar) are respected, including when installed to the home screen.

### 4.2 On a computer

```
┌────────────────────────────────────────────────────────────────┐
│ Invoicer  ● Saved   [New] [Mark as paid] [⋯] [☾] [Export PDF]  │
├──────────────────────────────────────────────┬─────────────────┤
│                                              │ Settings        │
│     ┌──────────────────────────────────┐     │  Currency       │
│     │ [logo]              TAX INVOICE  │     │   (MVR) (USD)   │
│     │ From ...  TIN ...   No.  INV-001 │     │  GST            │
│     │                     Date ...     │     │  Service charge │
│     │ Bill to ... TIN ... Due  ...     │     │  Discount       │
│     │ ──────────────────────────────── │     │  Page size      │
│     │ ⠿ Description    Qty  Rate   Amt │     │ GST checklist   │
│     │ ⠿ ...                            │     │  ✓ Seller TIN   │
│     │ + Add line                       │     │  ! Buyer address│
│     │              Subtotal       ...  │     │ Appearance      │
│     │              GST 8%         ...  │     │  Template       │
│     │              Total (MVR)    ...  │     │  Accent ● ● ●   │
│     │              Paid           ...  │     │ Signature       │
│     │              Balance due    ...  │     │                 │
│     │ Notes / Payment details   [sign] │     │                 │
│     └──────────────────────────────────┘     │                 │
└──────────────────────────────────────────────┴─────────────────┘
```

- **Toolbar:** app name, save indicator ("Saving…" / "Saved"), New, Mark as paid, overflow menu (Download PDF file, Download backup, Import backup, Load example, Keyboard shortcuts), theme menu (Match system, Light, Dark), and the primary **Export PDF** button, which opens the print view.
- **Sheet:** a white page with a soft shadow on a neutral canvas, at true page proportions. Here the sheet you edit is already the page that prints.
- **Settings panel:** collapsible, on the right.

### 4.3 The invoice sheet

Every text on the sheet is editable in place: it looks like finished text, shows a subtle outline on hover and a clear focus ring when active. Empty fields show a placeholder on screen and **disappear in the PDF**.

| Block | Fields |
| --- | --- |
| Header | Document title, invoice number, invoice date, payment terms, due date, reference / PO number (optional) |
| From (seller) | Logo, business name, address (multi-line), TIN (optional), email, phone |
| Bill to (buyer) | Name, address (multi-line), TIN (optional), email, phone. No logo (§4.4). |
| Line items | Description, optional detail line, quantity, unit price (excluding GST), GST treatment, amount (calculated) |
| Totals | Subtotal, discount, service charge, GST, charges without GST, **Total**, amount paid, **Balance due** (see §4.5 and §4.6) |
| Footer | Notes, payment details (bank account etc.), terms, signature |
| Stamp | PAID stamp with the date, when fully paid |

Line items:

- **+ Add line** below the items; pressing Enter in the last row also adds one.
- **Drag to reorder** using the grip handle at the start of each row (always visible on touch screens, on hover otherwise). In the table layout the grip sits in the page margin, so the columns line up with the headings. Alt+↑/↓ does the same from the keyboard, keeping focus and the caret in the field; a screen reader hears "Moved to line 2 of 4". A drag works the same way in every browser (SortableJS's own pointer drag, not the browser's), with the dragged line lifted under the pointer.
- Row actions: move up, move down, duplicate, delete (with undo), in a row menu (⋯), with their shortcuts shown on a computer. The menu button is always visible on touch screens and in the card layout; in the table layout on a computer it shows on hover or focus.
- At least one row always exists.
- Numbers are right-aligned with tabular figures; money inputs accept what people type (`1,200.50`, `1200.5`) and format on blur.

### 4.4 Logo (the seller's)

The seller's party block has a logo slot with two explicit buttons. The client has no logo (§2):

- **Add logo** — opens the file picker. If a logo is already there, the button reads **Replace logo** and picking a file replaces it.
- **Remove** — removes the logo. Only shown when a logo exists. Followed by an undo toast.

Details:

- Accepts PNG, JPEG, WebP and SVG, up to 5 MB. Anything else gets a clear inline message.
- Raster images are downscaled to a maximum of 800 px on the longest side before storing.
- On a computer, dropping an image onto the slot, or pasting one while a slot button has focus, also works, as a bonus; the buttons remain the primary path.
- The buttons and the empty slot never appear in the PDF.
- The logo sits at the top of the seller's block, so on a computer it is top-left, across from the title.
- Invoices saved while the client could have a logo still read: the stored shape keeps the field. Such a logo is dropped when the invoice is opened or a backup is imported, and its image is deleted once the invoice is saved without it.
- The type is read from the file's own bytes, not its name. Photos come out upright. Images within 800 px, and SVGs, are kept as they are; larger ones are re-saved in their own format (PNG where the browser cannot write WebP). Images over 50 megapixels are refused, so a phone never runs out of memory decoding one.
- If the image cannot be stored (for example, the device is out of space), the logo stays as it was and the slot says why.

### 4.5 GST

**The app accepts any invoice.** GST details are there to be filled in when they apply. Nothing is required, nothing is validated against tax rules, and nothing blocks export.

What a Maldivian tax invoice normally carries (from MIRA guidance, see §11), and where it lives in the app:

| On a tax invoice | In the app |
| --- | --- |
| The words "Tax Invoice" | Document title defaults to **TAX INVOICE** when GST is on, **INVOICE** when it is off. Editable either way. |
| Seller's name, address and TIN | Seller block, with a **TIN** field |
| Buyer's name, address and TIN | Buyer block, with a **TIN** field |
| Invoice number | Auto-numbered, freely editable |
| Invoice date | Header |
| Description of the goods or services | Line items |
| Value excluding GST | Subtotal (and per-line amounts) |
| GST charged | **GST 8%** row, showing the rate |
| Total including GST | **Total** row |

GST settings (side panel):

- **GST:** 8% (the default) · No GST · 17% (tourism sector) · Custom rate. The rate is stored on the invoice and can be edited.
- **No GST** is a first-class choice: the title becomes INVOICE, and the GST rows, per-line treatment and GST checklist disappear. TIN fields stay available. The choice is remembered with the business details.
- **Per-line treatment:** each line is Standard, **Zero-rated** or **Exempt**. Standard is the default and shows nothing; the other two show a small tag on the line. When an invoice has such lines, the totals show the zero-rated and exempt values on their own rows.
- **Service charge:** off by default. When switched on it is 10% (editable), added after discount.
- **Charge GST on service charge:** a switch shown with the service charge, **on by default**, so GST is calculated on the price plus service charge. Switch it off and GST is calculated on the price alone.
- **Charges without GST** (optional): labelled amounts added after GST, for example Green Tax.
- **USD invoices:** optional "Show MVR equivalent" with an exchange rate you type in; shows the GST and the total in MVR underneath.

**GST checklist** (side panel, never printed, only when GST is on): a live list of the usual tax-invoice details — seller name, address, TIN; buyer name and address; invoice number; date; at least one described line — with a tick or a quiet "not filled in" against each. Clicking an item jumps to the field: on a phone the settings sheet closes and the field is focused instead of the Settings button. It is a reminder only.

Settings, in the order the totals are worked out: currency (with Show MVR equivalent for a USD invoice), GST, discount, service charge, charges without GST, page size, the GST checklist, then appearance (template and colour). Each optional part is a switch that shows its fields when on.

- **Show MVR equivalent** waits for a rate when switched on: with none typed, nothing is stored, so after a reload the switch is off again. The page shows the rate ("1 USD = 15.42 MVR") and the GST and total in MVR under the totals.
- **Discount** switches between Percentage and Amount; the value starts again at zero with the other kind, because 10 means 10% for one and 10.00 for the other. An amount larger than the subtotal takes off the subtotal and no more, and the settings say so.
- **Charges without GST** each have a name and an amount; removing one offers undo.

Calculation order (all in one tested function):

1. Line amount = quantity × unit price.
2. Subtotal = sum of line amounts.
3. Discount, spread across lines in proportion.
4. Service charge on the discounted subtotal, spread the same way.
5. GST = rate × the Standard-rated share of the discounted subtotal, plus that share of the service charge when "Charge GST on service charge" is on. Rounded once.
6. Charges without GST.
7. **Total.**
8. Amount paid and **Balance due**.

### 4.6 Payments and the PAID stamp

- A **Payments** area under the totals: **+ Record payment** adds a row with date, amount and an optional note (for example "Bank transfer"). Any number of payments.
- The totals show **Amount paid** and **Balance due** as soon as there is a payment.
- Status is always worked out from the numbers: Unpaid, Partially paid, Paid.
- **Mark as paid** records one payment for whatever is still outstanding, dated today. Once the invoice is settled the button shows **Paid ✓**; pressing it offers **Mark as unpaid**, which removes that settling payment (undoable).
- **PAID stamp:** a rotated rubber-stamp mark with the date of the final payment. It appears on the sheet and in the PDF whenever the balance due is zero, and disappears if the invoice is edited so that money is owed again.
- A payment larger than the balance is flagged inline.
- The page lists the payments (date, note, amount) under the totals, with **Balance due** in bold. A payment with no amount yet is not printed.
- When the payments recorded by hand settled the invoice, there is no payment of Mark as paid's to take back, so pressing **Paid** explains that one must be deleted or changed instead.

### 4.7 Export to PDF

Two ways to get the PDF, one set of pages.

**On a phone — Save PDF.** Phones give no dependable print view: Chrome on Android hides it under Share → Print, other browsers and in-app browsers may not have it at all, and it takes several steps when it is there. So the app builds the PDF file itself.

- Tap **Save PDF**. A sheet slides up showing the pages while the file is prepared (a second or two).
- **Save to phone** puts the PDF in the phone's Downloads, where WhatsApp, Viber, Telegram and email can attach it like any other file.
- **Share** opens Android's share sheet with the PDF already attached, to send it straight to one of those apps (D11).
- Nothing is uploaded; the file is made on the phone and it works offline.
- A blank invoice (no party and no line filled in) can still be saved; a note says the PDF will show only the title, dates and totals.

**On a computer — Export PDF.** Opens the browser's print view with only the invoice on the page; choose "Save as PDF" as the destination, or send it to a printer. Ctrl/Cmd+P does the same. A one-time hint explains the "Save as PDF" step.

Each device also has the other route in its menu: **Download PDF file** on a computer, **Print** on a phone for browsers that support it.

Common to both:

- The file is named from the invoice, for example `Tax Invoice INV-0007 - Acme Pvt Ltd.pdf`.
- Long invoices are split into pages by the app: rows never split across pages, the table header repeats, totals stay together, and every page has proper margins.
- Preview, the saved PDF file and the print view all show the same pages.
- A phone exports the same full-page layout as a computer, not the reflowed editing view.
- Colours, logos and the stamp are preserved; fonts and images are fully loaded first.

**The trade-off, stated plainly.** In the PDF saved from a phone, each page is a high-resolution picture of the invoice. It looks sharp on screen and prints well, but its text cannot be selected or searched, and files are larger (about 0.3 MB per page, measured in the Phase 5 trial on an Android phone). The print view on a computer still gives real, selectable text and small files. Selectable text in the phone PDF would mean drawing every template a second time with a PDF library; that is listed in §9.

### 4.8 New invoice

Choosing **New** opens a confirm dialog:

- Says the number the new invoice gets, what starts empty, and that the open invoice stays in Invoices (§4.14).
- Checkbox **Keep my business details** (ticked by default): seller name, address, TIN, contact, seller logo, signature, currency, GST and service-charge settings, payment details, terms, template, accent colour, page size.
- Checkbox **Keep client details** (unticked by default), for another invoice to the same client: the buyer's name, address, TIN and contact.
- On confirm: the open invoice is saved and kept; the new one starts with line items, payments, notes, reference and charges empty, and the buyer details too unless Keep client details is ticked; the invoice date is today; the invoice number advances (`INV-0007` → `INV-0008`). If the open invoice cannot be saved (the device is full), nothing is started and a dialog says so.
- **The number** follows the newest invoice (by when it was made), not the open one, and skips any number already in use, so opening an old invoice and choosing New never repeats a number.
- With both boxes unticked, everything is cleared back to a blank invoice. The invoice number still advances, so numbers are not reused by accident. The two boxes are independent: the client can be kept without the business details.
- An **Undo** toast is available for about 10 seconds: it opens the previous invoice again, in full, and deletes the new one. If its logo or signature cannot be stored again (the device is out of space), a dialog says so and what to do, rather than letting them go missing at the next visit. Duplicate, Import backup and Load example share this undo.
- Anything not in the list above starts as on a blank invoice even when the box is ticked: payment terms go back to Due on receipt (confirmed: they are not carried over), and the exchange rate, discount and title are reset (the title follows the kept GST setting).
- New sits in the toolbar on a computer and in the top-bar menu (⋯) on a phone. The dialog shows the number the new invoice will get.

### 4.9 Offline and install

- After the first visit the app opens and works **with no internet connection**. A service worker stores the app's files in the browser; no server is involved beyond GitHub Pages serving the static files.
- It can be **installed** to the home screen (or the dock / taskbar on a computer) and opens in its own window.
- When a new version is published, a toast offers **Update now**; the app never reloads itself mid-edit.
  - **Update now** saves the invoice first, then the new version takes over and this tab reloads. If the invoice cannot be saved, the update waits and the toast says so, with **Try again**. Where the browser is not saving at all (§4.11), the toast warns that updating clears the invoice.
  - Only the tab where Update now was tapped reloads. Any other open tab is now running a version whose files are gone (the PDF code loads on demand), so it says "Invoicer was updated in another tab" and offers **Reload**, which saves first. That toast cannot be swiped away; the first one can, and the new version then starts the next time the app is opened.
  - The browser looks for a new version when the app is opened. The app does not check while it is open, so it makes no requests after loading (§8).
- Installed apps are also less likely to have their stored data cleared by the browser.

### 4.10 Other extras

- **Templates:** Classic, Modern, Minimal. All three are arrangements of the same building blocks, so every field works in every template and switching loses nothing.
  - *Classic:* serif type; the title and rules in the accent colour; the parties on the left, title and details on the right.
  - *Modern:* sans-serif type; the column headings and the total on bands of the accent colour, the client on a pale tint of it; the seller beside the details, the client below across the page.
  - *Minimal:* sans-serif type, thin ink rules, the accent colour on the total alone; the logo, then title and details on the left, then the two parties side by side, starting level.
- **Accent colour:** eight preset swatches, each readable as text on white (WCAG AA), plus the browser's own colour picker. A colour too light to read on white paper gets a quiet warning. Text on accent backgrounds switches between white and near-black for contrast.
- **Dark mode:** follows the system by default; Light or Dark can be chosen and is kept in localStorage. Following the system needs no script, so the page never flashes the wrong colours while loading. Applies to the app only; the sheet, its controls and the PDF are always white.
- **Signature:** at the foot of the sheet, right-aligned in a wide sheet. **Add signature** offers **Draw signature** (finger, pen or mouse, in a dialog) or **Choose an image**; it reads **Replace signature** once there is one, and **Remove** is undoable, bringing back the signer's name too. A drawn signature is cropped to the ink on a transparent background and goes through the same checks as a logo. Optional signer name under the line. Choosing an image is the way to add one from the keyboard.
- **Backup:** *Download backup* saves a single `.json` file containing every invoice and their images, and the saved clients and items, named after the open invoice: `Invoicer backup INV-0007 2026-12-03.json`. *Import backup* checks the file (§5.3), then asks first, saying how many of its invoices are not here yet and which one opens. Only those are added, matched by id, so nothing here is changed or removed and importing the same file twice adds nothing. The import can be undone like New, which deletes what it added. A file that cannot be used gets a plain message saying why and what to do.
- **Auto-numbering:** the trailing number of the invoice number increments on New.
- **Payment terms:** Due on receipt, Net 7, Net 15, Net 30, Custom. Picking one sets the due date; editing the due date switches to Custom.
- **Undo:** deleting a line or payment, removing a logo or signature, Mark as unpaid, and New all offer undo.
- **Keyboard shortcuts** (computer): Ctrl/Cmd+P export (through Export PDF, so the one-time hint still shows), Ctrl/Cmd+Enter add a line (below the current one, or at the end), Alt+↑/↓ move line, Ctrl/Cmd+Shift+Backspace delete line. Ctrl/Cmd+Backspace keeps its usual meaning in a field (delete a word, or to the start of the line on a Mac). The current line is the one with a field in focus. They are listed under **Keyboard shortcuts** in the computer's menu, written as a Mac writes them (⌘ ⌥ ⇧ ⌫) on a Mac.
- **Overdue hint:** if the due date has passed and money is still owed, a quiet "Overdue" chip appears (never printed).
- **Load example:** opens a sample tax invoice as a new invoice, so a first-time visitor sees a finished result immediately: made-up names, `example.com` addresses and placeholder TIN and account numbers, partly paid, under the next number. The open invoice is kept. It does not ask first; it can be undone like New, which deletes the sample.

### 4.11 Things that were not in the brief but matter

- **Data-loss protection.** Browser storage can be cleared by the user, or by the browser when the device runs short of space. The app asks the browser for persistent storage and offers the backup file as the safety net.
- **The data belongs to the web address.** Stored invoices are tied to `invoicer.shujau.dev`. Using that address from day one means nothing has to be moved later, and the app's storage is not shared with any other site.
- **Two tabs open.** A second tab editing the same invoice would silently overwrite the first. Tabs notify each other; a background tab reloads the latest data when it becomes active again (shown and focused), and says "Updated with changes made in another tab". A tab already in use when told catches up at once. Changes a tab has not saved yet are never thrown away: they are kept, and once saved they are the latest for the other tabs. A New in one tab is followed by the others.
- **Storage unavailable.** If IndexedDB cannot be used (some private modes, full storage), the app keeps working in memory and shows a clear, non-blocking notice that changes will not be kept.
- **Money correctness.** No floating-point money math; see §5.2.
- **Privacy.** No analytics, no remote fonts, no third-party requests. Stated in the app: "Your data stays in this browser."
- **Who answers for an invoice.** "You are responsible for what your invoices say and how you use them. Invoicer doesn't check invoices against tax or other rules, and its makers accept no responsibility for invoices that are false or misleading, or used to deceive anyone." It shows above the invoice (in Edit and Preview) in a notice with a **Dismiss** button; dismissing is never stored, so it is back the next time the app loads. It is also always at the foot of the settings, under **About Invoicer**, with "Your invoices stay in this browser. Nothing is sent anywhere." It is part of the app only and never appears on the sheet, the PDF or the print view. It is plain wording, not legal advice, and does not describe the app as tax-compliant.
- **Accessibility.** Full keyboard operation, visible focus, labelled controls, reduced-motion support, WCAG AA contrast in both themes. Every field on the sheet is at least 24 px tall (WCAG 2.2's smallest target), 44 px on touch. An axe-core scan against WCAG 2.2 A and AA runs in the end-to-end tests over every state (blank, filled, settings, menus, dialogs, Preview, the export sheet, the toast), at phone size and on a computer, in light and dark; it must find nothing serious or critical. Tab reaches every group of choices in the settings, including the colour swatches.
- **Multi-page invoices** and **page size** (covered above).

### 4.12 Saved clients

Added after v1, for people who invoice the same few clients again and again.

- **Saved without a step of its own.** When a PDF is saved or shared from the export sheet, or the print view opens, the invoice's client is added to the list. A client of the same name (ignoring case and extra spaces) is updated to the latest details instead of being added twice. A client without a name is not saved.
- **Choose client** sits beside the Bill to heading while the list has anyone in it, and is never printed. It opens a list (a bottom sheet), alphabetical, each client with the first line of the address under the name (or else the TIN, email or phone).
- **Tapping a client** fills in all of Bill to (name, address, TIN, email, phone) and closes the list. If it replaced another client's details, the toast offers Undo ("Bill to changed to …"); filling an empty Bill to needs none.
- **Removing** is the bin beside each client. Toasts sit beneath an open sheet, so the Undo appears in the list, in the removed client's place, until the list closes. Removing the last client leaves the list open with its Undo; once the list closes, focus goes to the client name, because Choose client has gone.
- A removed client comes back the next time a PDF is saved for them.
- **Backup** includes the list. Importing adds the clients that are not saved yet, matched by name, and never changes or removes one already there; the import's Undo takes the added ones away again.
- At most 200 clients are kept; beyond that, new ones are not added, but saved ones still update.
- The list loads at startup and again each time it opens, so a client saved in another tab is there. Each change reads the stored list before writing it, one change at a time.

### 4.13 Saved items

Added after v1, for people who sell the same things again and again (the same books to the same shops).

- **Saved without a step of its own**, like clients (§4.12): when a PDF is saved or shared, or the print view opens, every line with a description is saved: its description, details, unit price, GST treatment and the invoice's currency. The quantity is not kept, because it differs every time. A line whose description matches a saved item (ignoring case and extra spaces) updates it to the latest price and details instead of adding it twice; of two such lines on one invoice, the last wins.
- **Add saved item** sits beside Add line while the list has anything in it, and is never printed. It opens a list (a bottom sheet), alphabetical, each item with its price and currency on the right and, under the description, the first line of its details and a GST treatment other than Standard.
- **A search box** appears once there are seven or more items. It matches every word typed, in the description or details, ignoring case.
- **Tapping an item** adds it as a line and closes the list: it fills in the last line when nobody has typed into it (a new invoice's empty line), or else adds a line at the end, with quantity 1. Focus goes to the line's quantity, the usual next thing to change. No undo is needed: Delete line has one.
- **The price is copied as saved**, never converted (§4.5): an item saved on an MVR invoice adds 250.00 to a USD one too. The list shows each price with its currency so this is plain.
- **Removing** works as for clients: the bin, with Undo in the item's place until the list closes. A removed item comes back the next time a PDF is saved with it.
- **Backup** includes the list, imported the same way as clients: only items not saved yet are added, and the import's Undo takes them away again.
- At most 500 items are kept; beyond that, new ones are not added, but saved ones still update. The list is stored and kept up to date across tabs as clients are.

### 4.14 Invoice list

Added after v1, so past invoices can be looked back at without keeping backups.

- **Every invoice is kept** in the browser. New, Duplicate, Load example and Import save the open invoice first and open another beside it; nothing is deleted except from the list.
- **Invoices** sits in the top bar on a phone (a folder icon beside Settings) and in the toolbar on a computer. It opens a bottom sheet listing every invoice, newest first (by invoice date, then by when it was made). Each row shows the number, the date and client, the total with its currency, and **Paid**, **Overdue** or **Part paid** where that applies. The open invoice is marked **Open**. A **New invoice** button at the top opens the New dialog.
- **Tapping an invoice** opens it and closes the list. The open invoice is saved first; if it cannot be saved, it stays open and a dialog says so. The invoice opened last is the one the app opens to (§5.3).
- **Each row's menu (⋯)** has **Duplicate** and **Delete**.
  - *Duplicate* opens a copy under the next number, dated today, its due date following its payment terms. It keeps everything (client, lines, notes, settings, logo and signature) except the payments, so the copy starts unpaid. Undo deletes the copy and opens the invoice that was open.
  - *Delete* removes the invoice, with **Undo** in its place until the list closes, as for saved clients (toasts sit under an open sheet). Deleting the open invoice opens the newest one left, or, when it was the last, a blank invoice under the next number that keeps the business details. The undo puts the invoice back, with its images, and opens it again if it was open.
- **A search box** appears once there are seven or more invoices, matching the number or the client.
- An invoice another version of the app saved, which this one cannot read, is never shown, changed or deleted; the list says how many there are.
- When the browser is not saving at all (§4.11), the list holds only the open invoice and says why.
- Another tab follows an invoice opened here, as it follows New (§4.11).

---

## 5. Architecture

### 5.1 Layers

```
components  →  stores (Pinia)  →  domain (pure TypeScript)
                    ↓
                storage (IndexedDB / localStorage)
```

- **domain/** — types, money math, GST and totals, payments, numbering, dates, defaults, validation schema, migrations. Pure functions. No Vue, no DOM, no storage. Fully unit-tested.
- **storage/** — the only code that touches IndexedDB or localStorage.
- **stores/** — the single source of truth for the invoice in memory. Components never write to storage directly.
- **components/** — presentation and interaction only. Calculated values come from the store's getters, never from arithmetic in templates.

### 5.2 Data model

```ts
type CurrencyCode = 'MVR' | 'USD'
type GstTreatment = 'standard' | 'zeroRated' | 'exempt'

interface Invoice {
  id: string                    // uuid
  schemaVersion: number
  title: string                 // "TAX INVOICE" | "INVOICE" | custom
  number: string                // "INV-0001"
  issueDate: string             // ISO date, yyyy-mm-dd
  paymentTerms: 'receipt' | 'net7' | 'net15' | 'net30' | 'custom'
  dueDate: string | null
  reference: string
  from: Party
  to: Party
  items: LineItem[]
  currency: CurrencyCode
  mvrPerUsdE4: number | null    // exchange rate × 10 000; only for "Show MVR equivalent"
  discount: { kind: 'percent' | 'fixed'; value: number } | null
  serviceCharge: { rateMilliPercent: number; gstApplies: boolean } | null
  gst: { preset: 'general' | 'tourism' | 'custom'; rateMilliPercent: number } | null  // null = No GST
  extraCharges: { id: string; label: string; amountMinor: number }[]   // no GST, e.g. Green Tax
  payments: Payment[]
  notes: string
  paymentDetails: string
  terms: string
  signature: { assetId: string; signerName: string } | null
  appearance: { template: 'classic' | 'modern' | 'minimal'; accent: string; pageSize: 'a4' | 'letter' }
  createdAt: string
  updatedAt: string
}

interface Party {
  name: string; address: string; tin: string; email: string; phone: string
  logoAssetId: string | null   // the seller's logo; always null for the client (§4.4)
}

interface LineItem {
  id: string
  description: string
  details: string
  quantityMilli: number         // quantity × 1000, integer
  unitPriceMinor: number        // integer laari / cents, excluding GST
  gstTreatment: GstTreatment
}

interface Payment {
  id: string
  date: string
  amountMinor: number
  note: string
  settling: boolean             // true when added by "Mark as paid"
}

interface Asset {
  id: string; blob: Blob; mime: string; width: number; height: number
}
```

Money rules:

- All amounts are **integers in minor units** (laari for MVR, cents for USD). Quantities are integer thousandths; percentages are integer thousandths of a percent. Arithmetic is integer multiplication followed by a single rounding division.
- Rounding is half away from zero. Line amounts are rounded per line; discount, service charge and GST are each rounded once. Amounts spread across lines use the largest-remainder method so the parts always add up to the whole.
- Currencies are described in one table (code, label, decimals). Adding a currency later is one entry.
- Switching between MVR and USD keeps the typed numbers as they are; it never converts.
- GST presets (8% general, 17% tourism) live in one domain file.
- One function, `computeTotals(invoice)`, produces every calculated number shown on the sheet: subtotal, discount, service charge, zero-rated value, exempt value, taxable value, GST, extra charges, total, amount paid, balance due, payment status, and the MVR equivalents.
- Paid status is **derived** from payments and the total. It is never stored.
- **All amounts are zero or positive**, and an invoice is bounded (`LIMITS` in `domain/invoice.ts`): 200 lines, 100 payments, 20 charges without GST, 1,000,000,000.00 per price, line, payment or charge, 1,000,000 units per line, rates up to 100%, exchange rate up to 100 MVR per USD. These keep every calculated number, including the MVR equivalent, exact as a JavaScript number. The schema enforces them; the editor keeps typed values within them: a value beyond a limit stays in the field with a plain message and is not stored, and the store refuses it too.
- The **Zero-rated** and **Exempt** rows show those lines after discount, before service charge. With No GST they are not shown and every line counts as standard; each line keeps its treatment for when GST is switched back on.
- **Balance due is never negative.** An overpayment shows as a separate amount (for the inline flag) and the invoice counts as paid. An invoice with a total of zero is never paid, so a blank invoice is never stamped.
- The PAID stamp is dated by the latest payment.
- Invoice numbers that do not end in digits get `-2` on New (`ABC` → `ABC-2`), so a number is never reused.

### 5.3 Persistence

IndexedDB database `invoicer`, version 1:

| Store | Key | Contents |
| --- | --- | --- |
| `invoices` | `id` | Invoice records |
| `assets` | `id` | Logo and signature Blobs |
| `meta` | name | `currentInvoiceId`, `lastInvoiceNumber`, `printHintSeen`, `savedClients` (§4.12), `savedItems` (§4.13) |

localStorage: `invoicer:theme` only.

Behaviour:

- **Startup:** read `currentInvoiceId` (the invoice last opened or saved) → load → migrate if needed → validate → show. If nothing is stored, start a blank invoice; it is stored with the first change, not before. The sheet renders only after this completes, behind a brief skeleton, so there is never a flash of empty fields.
- **A stored invoice that cannot be read** is never deleted or overwritten, and the app says so in plain words:
  - *Damaged* (fails validation): it stays where it is, a blank invoice is started under a new id, and saving carries on with that one.
  - *From a newer version of the app*: it stays untouched and nothing is saved until the page is reloaded, so an older copy of the app cannot damage it.
- **Storage unavailable** (IndexedDB missing, refused, or not open within 5 seconds): the app works in memory and shows a non-blocking notice that changes will not be kept.
- **Autosave:** every change is saved after a ~400 ms pause, and immediately when the tab is hidden or closed. Saves never overlap. The save indicator reflects the state; a failed save (for example, the device is out of space) is reported and retried with the next change.
- **Writes are validated** with the same schema as reads, so nothing is stored that could not be read back.
- **Other tabs** (§4.11): after each save a tab says so on a `BroadcastChannel` (`storage/tabSync.ts`), naming the invoice, never sending it. A tab that hears it is out of date until it reads the stored invoice again, with its images; if that is its own copy, nothing changes. A stored invoice from a newer version stops the tab saving, as at startup. Where `BroadcastChannel` is missing, tabs are not told.
- **Persistent storage** is requested after the first successful save, not on load, because Firefox may ask the person.
- **Images:** stored as Blobs, shown through object URLs that are released when no longer used. They load with the invoice, before the sheet shows. Replacing or removing an image deletes the old Blob once the invoice without it has been saved; an undo keeps the removed image in memory and stores it again. When the app opens, images left behind by a visit that closed before saving are deleted too. Nothing is deleted while any stored invoice cannot be read, because its images cannot be told apart from unused ones. An invoice that refers to a missing or damaged image stops referring to it. When storage cannot be used, images are kept in memory like the rest of the invoice.
- **Every invoice is kept** (§4.14). New, Duplicate, Load example and Import first save the open invoice; if that fails, nothing replaces it. The new invoice gets a new id. The previous invoice and its images are also kept in memory while the undo is on offer, so it works even if another tab deleted them. Undo deletes what was started (all of an import's invoices) and any image only those used. Opening an invoice from the list writes `currentInvoiceId` and tells the other tabs. Deleting from the list deletes the record at once (never the current one: the invoice that takes its place is made current first) and keeps it and its images in memory for the undo; images nothing uses any more go with the next sweep. A record that cannot be read is never deleted.
- **The invoice list** reads every record, migrated and validated, each time it opens or invoices are added or deleted (`readAllInvoices`), and counts those it cannot read. The open invoice is always shown from memory, with changes not saved yet.
- **Saved clients and saved items** are each one validated list in `meta` (`savedClients`, `savedItems`), not stores of their own, so adding them needed no database upgrade. A list that fails validation is read as empty and left as it is until the next change. The rules they share (matching by name, sorting, the limit, restoring, adding from a backup) are in `domain/savedList.ts`, and the storage queue in `stores/savedList.ts`.
- **Schema changes:** every stored record carries `schemaVersion`. Each change adds a migration step (`domain/migrations.ts`) and a test with a fixture of the old shape. `domain/fixtures/invoice-v1.ts` is a frozen version-1 record and is never edited.
- **Backup file:** `{ app: 'invoicer', schemaVersion, invoice, invoices, assets: [{ id, mime, dataUrl }], clients, items }`, validated on import and run through the same migrations. `invoice` is the open one and `invoices` the others, so an older copy of the app, which reads only `invoice`, still imports the open one. `invoices`, `clients` and `items` came after v1 and are optional when read, so an older backup imports with none. Every image the invoices use is included once (they share the logo and signature). On import, each image's type is read from its bytes and it is checked and sized again like a picked logo; an image that is missing or unusable is left off and the confirmation says so. Invoices keep their ids: one whose id is stored already, readable or not, is skipped, so an import never writes over anything and the same file imported twice adds nothing. Any damaged invoice, or two with the same id, refuses the whole file, as does a file over 30 MB or from a newer version of the app.

### 5.4 Multiple invoices

Invoices are stored by id behind an `InvoiceRepository` (`get`, `put`, `delete`, `list`). v1 kept exactly one record; the invoice list (§4.14) stopped the deleting on New and at startup and added the list as a bottom sheet (`stores/invoices.ts`, `InvoicesSheet`), so no router was needed. The stored shape did not change, so there was no data migration.

### 5.5 Pages, PDF file and print

The sheet has two renderings built from the same components and the same data:

- **Editing view** — reflows to the screen, shows inputs and controls.
- **Paged view** — read-only, true page size (A4 or Letter in `mm`), split into pages. This single view feeds the phone Preview, the saved PDF file and the print view, so the three can never disagree.

Paging:

- `usePagination` measures the rendered blocks (header, each line item, totals, payments, notes, signature) and assigns them to pages: rows never split, the items header repeats on each page, the totals, payments, notes and signature each stay whole, every page has full margins. The signature never starts a page alone: when it does not fit, the notes, payment details and terms move to the next page with it; when none of those is filled in, the payments do, or the totals when there are no payments (unless the two together are taller than a page). If the payments do not fit either, they move whole; everything above breaks as usual.
- Every rendering draws the chosen template through `TemplateSheet`. The templates share `SheetArticle` (page size, margins, type and the blocks below the header) and differ in the header's arrangement and type family; a shared block's touch for one template uses the `tpl-modern:` or `tpl-minimal:` variant, from `data-template` on the sheet. The accent colours reach the sheet as `--accent`, `--on-accent` and `--accent-tint`, all plain `#rrggbb`, so the PDF capture needs no colour mixing.
- The pages are measured from a hidden copy of the paged sheet, laid out at true page width. Measuring stops while print styles apply, because the copy is hidden then. Any change to the invoice, a font or an image measures again.
- What is not printed: a line nobody has typed into, a party with nothing filled in, and an empty detail together with its label (TIN, due date, reference, notes…). A line's GST treatment shows only when it is Zero-rated or Exempt.
- A part taller than a whole page (possible only with very long text) starts its own page and is cut off at its foot; Preview and the export sheet say which part, so it can be shortened.
- Touch sizing (16 px type, 44 px targets) applies only to the editing view, through a `touch-edit:` variant, so a phone exports exactly the pages a computer does.
- At paper width the sheet being edited has the page's margins (16 mm by 15 mm). The table step's padding is limited to below paper width, because Tailwind orders container queries in mm before those in rem and a plain `@table:` padding would win.
- Each editable field has a plain-text twin used in the paged view, so long text is never clipped and placeholders, controls, drag handles and the GST checklist never appear.
- The page layout uses **container queries, never viewport breakpoints**, so the paged view is identical on a phone and a computer. The sheet has two steps, defined once as tokens: **table** (`--container-table`, 38rem), where line items become a table and the header splits into two columns, and **paper** (`--container-paper`, 200mm), where the sheet is the real page with margins in mm and type in pt.
- In the editing view on a touch screen, the sheet's type stays at 16 px even at paper width (a tablet), so no field is too small to type in. The paged view does not follow this.

PDF file (phones, and "Download PDF file" on a computer):

- Each page element is captured as a PNG image at 200 dpi (chosen in the Phase 5 trial: sharp text, and no larger than JPEG because a page is mostly white), one page at a time to keep memory low, and placed on a PDF page of the matching size.
- Fonts and images are fully loaded before capture. The PDF code is loaded only when the export sheet opens, and is part of the offline cache.
- **Save to phone** downloads the file. **Share** uses the Web Share API with the file attached; it must start from a direct tap, which is why the file is built first and the buttons are enabled once it is ready. Where a browser cannot share files, only Save is shown.

Print view (computers, and "Print" on a phone where supported):

- Prints the paged view, one element per printed page, with zero page margin so the browser adds no header or footer text.
- Before printing: wait for fonts and images, set the document title for the filename, restore it afterwards.
- `print-color-adjust: exact` keeps the accent colour and the stamp.
- If the print view does not open (the browser ignores the request), the app says so and offers the PDF file instead.
- jsPDF's optional extras (`html2canvas`, `dompurify`, `canvg`), used only by features the app never calls, are pointed at an empty module in `vite.config.ts`, so about 380 kB is never built or cached.

### 5.6 Offline and deployment

- `vite-plugin-pwa` precaches every built file (HTML, JS, CSS, fonts, icons). Nothing is fetched at runtime, so there is no runtime caching to configure.
- Registration uses the **prompt** flow: a new version waits until the user accepts the update toast.
- Web app manifest with name, icons, theme colours, `display: standalone`, and relative `id`, `start_url` and `scope`. Background and theme colour are the light canvas (`#f3f4f6`); once loaded, the page's own `theme-color` follows the theme.
- Icons: 192 and 512 px PNGs of the favicon (`any`), and the same page on a full-bleed accent square (`maskable`, artwork inside the central 80 %) for Android's icon shapes. `scripts/make-icons.js` draws them; the PNGs are committed.
- The precache is every built file, about 1.5 MB in 30 files, including the PDF code and every font subset. The service worker is registered by `useAppUpdate`, not by the plugin's injected script.
- End-to-end tests check, against the production build: opening, editing and restoring with the network off; making a PDF file with the network off; Update now keeping what was typed; and a second tab being told, not reloaded. The update tests serve the build on an address of their own and change its `sw.js`, as a deploy does.
- `.github/workflows/deploy.yml`: on push to `main` → install → typecheck → lint → unit tests → build → deploy to GitHub Pages. A failing check blocks the deploy.
- The site is public; on a free GitHub plan the repository must be public too.

**Custom domain `invoicer.shujau.dev` — yes, this works.** One-time setup that only you can do, needed before Phase 10:

1. *Done 2026-12-02.* **Cloudflare DNS:** add a `CNAME` record, name `invoicer`, target `asadhshujau.github.io`, proxy status **DNS only** (grey cloud). Keeping the proxy off lets GitHub issue the HTTPS certificate.
2. *Done 2026-12-03, at the Phase 10 release.* **GitHub → repository → Settings → Pages:** set Source to **GitHub Actions**, enter `invoicer.shujau.dev` as the custom domain, and tick **Enforce HTTPS** once the certificate is ready (it can take up to an hour). `.dev` addresses only work over HTTPS.
3. *Done 2026-12-02.* Verify `shujau.dev` under your profile's GitHub → Settings → Pages → Verified domains (not the repository's Custom domain box, which would serve the site there), so nobody else can claim a subdomain of it.

No `CNAME` file is needed in the repository when deploying through GitHub Actions.

**Before Phase 10:** the current build was published for testing at `https://asadhshujau.github.io/invoicer/` by a hand-run workflow, `deploy-test.yml`, for checks on a phone that cannot be made from a computer (Phases 5 to 9). Phase 10 replaced it with the release deploy above; once the custom domain is set, the `github.io` address redirects to it. Invoices typed in there were test data, kept by that address only.

### 5.7 Folder structure

```
src/
  main.ts
  App.vue
  domain/         invoice.ts  money.ts  currency.ts  gst.ts  totals.ts  payments.ts
                  numbering.ts  dates.ts  defaults.ts  checklist.ts  lines.ts  summary.ts  page.ts
                  images.ts  pagination.ts  fileName.ts  color.ts  templates.ts  backup.ts
                  savedList.ts  clients.ts  savedItems.ts  invoiceList.ts
                  schema.ts  migrations.ts  example.ts  ids.ts  test-fixtures.ts
                  fixtures/       frozen records of each stored schema version
  storage/        db.ts  meta.ts  invoiceRepository.ts  assetRepository.ts  prefs.ts  tabSync.ts
  stores/         invoice.ts  invoices.ts  assets.ts  savedList.ts  clients.ts  savedItems.ts
                  ui.ts    (ui: panels, Edit / Preview, dialogs and the undo toast)
  composables/    useAutosave.ts  usePagination.ts  usePdfFile.ts  useShare.ts  usePrint.ts
                  useTheme.ts  useShortcuts.ts  useSortableRows.ts  useAppUpdate.ts
                  useMediaQuery.ts  useNumericText.ts  useSoftKeyboard.ts  usePageStyle.ts
                  useImageFile.ts  useSheetMode.ts  useExport.ts  useSheetColors.ts
                  useJumpToField.ts  useBackup.ts  useTabSync.ts  useSwapUndo.ts
                  useRememberInvoice.ts  useInvoiceList.ts
  components/
    app/          AppBar  BottomActionBar  SettingsPanel  GstChecklist  NewInvoiceDialog
                  ExportSheet  PrintDialogs  SaveIndicator  PaidButton  OverflowMenu  UpdateToast  UndoToast
                  ThemeMenu  ThemeRadioItems  BackupDialogs  SignaturePad  ShortcutsDialog  InvoicesSheet
                  ResponsibilityNotice  StorageNotice  responsibility.ts
                  settings/   CurrencySettings  GstSettings  DiscountSettings  ServiceChargeSettings  AboutSettings
                              ExtraChargesSettings  AppearanceSettings
    paper/        InvoicePaper  PagedInvoice  PageMeasure  PagePreview  PartyBlock  ClientPicker  ItemPicker  SavedListSheet  LogoSlot  InvoiceMeta  ItemsTable  ItemRow
                  TotalsBlock  PaymentsBlock  NotesBlock  SignatureBlock  PaidStamp
                  SheetArticle  TemplateSheet
                  templates/  ClassicTemplate  ModernTemplate  MinimalTemplate
    fields/       EditableText  EditableMultiline  EditableMoney  EditableNumber  EditableDate  EditableSelect
    ui/           Button  IconButton  Dialog  BottomSheet  Popover  Switch  SegmentedControl  Tooltip
                  NumberInput  controlClasses.ts
  styles/         main.css  print.css
  stubs/          unused.ts    (stands in for jsPDF's unused extras)
public/           favicon.svg  icons/  (the manifest's PNGs, made by scripts/make-icons.js)
scripts/          make-icons.js  icons/maskable.svg
e2e/
test/             setup for the component and store tests
.github/workflows/deploy.yml
```

---

## 6. Design language

- **Feel:** calm, precise, quietly premium. Generous whitespace, a restrained neutral palette, one accent colour, crisp type.
- **Canvas vs sheet:** the app chrome is understated so the sheet is the hero. The sheet looks like paper in both themes.
- **Tax data without the clutter:** TINs sit quietly under each party's name; GST treatment shows only when a line is not standard; optional totals rows appear only when used. A full tax invoice should still look elegant.
- **Type:** Inter Variable; tabular figures for all numbers.
- **Motion:** short and purposeful (150–200 ms) — rows sliding in and out, rows settling after a drag, the stamp pressing on, the save indicator changing. All motion is disabled under "reduce motion".
- **Feedback:** every action answers immediately: toasts for undo, inline messages for problems, never a silent failure.
- **Tokens:** colours, radii, shadows and spacing are defined once in the Tailwind theme and used everywhere; no one-off values.

---

## 7. Phases

Each phase ends with typecheck, lint and tests passing, a check in a real browser **at phone width first, then desktop**, and a commit. Phone layout is built into every phase from Phase 3 on; it is not a polish step.

| # | Phase | Delivers | Done when |
| --- | --- | --- | --- |
| 0 | Scaffold | Vite + Vue + TS + Tailwind v4, Pinia, lint/format/test tooling, fonts, theme tokens, empty app shell, `.gitignore`, README | `npm run dev`, `build`, `typecheck`, `lint`, `test` all work |
| 1 | Domain core | Types, defaults, money math, currency table, GST and totals, payments, numbering, dates, checklist, schema | Unit tests cover rounding at .5, discount + service charge + GST ordering, GST on service charge on and off, mixed standard / zero-rated / exempt lines, payments and status, MVR equivalent, numbering edge cases |
| 2 | Persistence | IndexedDB layer, repositories, invoice store, autosave, startup restore, migrations scaffold, storage-unavailable fallback | Reloading the page restores the exact state; tests run against `fake-indexeddb` |
| 3 | Sheet editor | Phone layout first (top bar, bottom action bar, line-item cards, settings bottom sheet), then the desktop layout. Editable fields, header, both parties with TIN, line items with GST treatment, totals, notes — Classic template; save indicator; currency and GST settings | A complete invoice can be typed in comfortably with one thumb on a phone, and survives reload |
| 4 | Logos | Image pipeline (validate, downscale, store), logo slots with Add / Replace / Remove for both parties (the client's was removed in revision 19) | Logos persist across reload; replace and remove clean up storage |
| 5 | PDF export | Paged view and pagination, phone Preview, PDF file with Save to phone and Share, print view for computers, filename, page size, one-time hint | Tests confirm one page for a short invoice and clean breaks for a 40-line one, with no edit controls, in both the PDF file and the print view. **Checked by hand in Chrome on an Android phone**: the PDF saves to Downloads, opens correctly, and can be attached or shared in WhatsApp, Viber and Telegram (*done 2026-12-02*, from the test build). Then desktop Chrome, Safari, Firefox. The same check from the installed app is made in Phase 10, once there is a manifest to install from |
| 6 | Payments + Paid | Payments block, amount paid, balance due, Mark as paid / unpaid, PAID stamp | Partial and full payment flows behave as in §4.6; stamp appears in the PDF only when settled |
| 7 | New invoice | Confirm dialog, keep-details and keep-client logic, auto-numbering, undo | Every checkbox combination behaves as in §4.8; undo restores everything including images |
| 8 | Extras | Settings panel polish, GST checklist, discount (percentage or fixed, D3), service charge, charges without GST, MVR equivalent, accent colour, Modern and Minimal templates, dark mode, signature, backup export/import, payment-terms presets, example data | Each works end to end; backup round-trips an invoice with images (*done 2026-12-03*, in Chrome at phone and desktop size, and **checked by hand on an Android phone**: drawing a signature with a finger, the custom colour picker, and importing a backup from Downloads) |
| 9 | Reorder + polish | Drag-and-drop rows, keyboard shortcuts, accessibility pass, motion, empty and error states, multi-tab handling, cross-browser print pass, full pass on an Android phone | Rows reorder by touch, mouse and keyboard; accessibility scan shows no serious issues (*done 2026-12-03*: checked in Chrome at phone, tablet and desktop size, in WebKit for print and reordering, and by the axe scan, which finds nothing serious; and **checked by hand on an Android phone**, from the test build: dragging a line by its grip, Move up / Move down, two tabs open on the invoice, the blank-invoice note, Save PDF and Share, and TalkBack reading out a moved line) |
| 10 | Offline + deploy | Service worker, manifest, icons, update toast, GitHub Actions workflow, production check on `invoicer.shujau.dev` | App loads and works with the network off; install works, and from the installed app on an Android phone a PDF saves, opens and shares as in Phase 5; the workflow deploys; acceptance checklist in §8 fully ticked (*built 2026-12-03*: offline loading, editing and PDF export, and the update toast, checked by test in Chrome at phone and desktop size; Chrome reports the app installable. *Done 2026-12-03*: released by the workflow; custom domain and HTTPS set; **checked by hand on an Android phone** on the live site, installed app included, and in desktop Safari, Firefox and Edge) |

After v1:

| # | Phase | Delivers | Done when |
| --- | --- | --- | --- |
| 11 | Saved clients | §4.12: clients saved on export, Choose client, remove with undo, the list in the backup | Choosing, replacing (with undo), removing (with undo) and the backup round trip work at phone and desktop size, and the list survives a reload (*done 2026-12-03*: checked by test in Chrome at phone and desktop size, and by hand on an Android phone) |
| 12 | Saved items | §4.13: lines saved on export, Add saved item with search, remove with undo, the list in the backup | Adding to an empty and a filled invoice, searching, removing (with undo) and the backup round trip work at phone and desktop size, and the list survives a reload (*done 2026-12-03*: checked by test in Chrome at phone and desktop size, and by hand on an Android phone) |
| 13 | Invoice list | §4.14: every invoice kept, Invoices list to open, duplicate and delete (with undo), numbering past the newest, every invoice in the backup | Opening, duplicating, deleting (with undo, the open one included), New from an older invoice and the backup round trip work at phone and desktop size, and the invoice opened last is restored on reload (*done 2026-12-03*: checked by test in Chrome at phone and desktop size, by the axe scan, and by hand on an Android phone) |

**Two things to prove first in Phase 5, before building the rest of it:**

1. **Saving a PDF on Android.** A short trial on a real Android phone, in Chrome and from the app installed to the home screen: capture a page with a logo, the stamp and the accent colour; build the PDF; save it; open it; send it through WhatsApp. The trial picks the capture library (`html2canvas-pro` or `modern-screenshot`), settles the resolution and measures the file size. This is the riskiest part of the project and the one part that cannot be checked from a computer, so it needs you or the client with a phone. The trial page is published for this (§5.6), so the phone only needs a link. If neither library is reliable, I stop and bring the options back to you.
   *Done 2026-12-02:* everything worked in Chrome and from the installed app, including WhatsApp, Viber and Telegram. Chosen: `html2canvas-pro`, PNG at 200 dpi; three A4 pages made an 872 KB file in 1.6 s.
2. **Pagination accuracy.** Measured page breaks must match what is captured and printed, including after fonts load and with long descriptions.

---

## 8. Acceptance checklist (v1)

- [x] Opening the app shows the last edited invoice exactly as it was left, including the logo, signature and payments.
- [x] First visit shows a blank, inviting invoice in MVR with GST at 8%, today's date and `INV-0001`.
- [x] Every field on the sheet is editable in place and saved automatically.
- [x] Line items can be added, duplicated, deleted, and reordered by drag, touch and keyboard; totals are always correct.
- [x] Currency switches between MVR and USD.
- [x] GST: 8% (default), No GST, 17% and custom all work; zero-rated and exempt lines are excluded from GST and shown separately; discount, service charge, the GST-on-service-charge switch and no-GST charges compute as in §4.5.
- [x] Any invoice can be exported, whatever GST details are filled in or left empty.
- [x] Both parties have a TIN field, and the GST checklist reflects what is not filled in.
- [x] The seller can Add, Replace and Remove a logo with explicit buttons; the client has no logo.
- [x] Partial payments reduce the balance due; settling the invoice shows the PAID stamp on screen and in the PDF.
- [x] On a phone, Save PDF puts a PDF file in Downloads in one step, with no print screen; it matches the Preview, is sharp when zoomed and printed, and can be attached or shared in WhatsApp, Viber and Telegram.
- [x] On a computer, Export PDF opens the print view; saving as PDF gives the same pages with real text.
- [x] Both have no interface elements, a sensible filename, and clean page breaks.
- [x] New clears the invoice, honours the keep-details checkbox, advances the number, and can be undone.
- [x] Templates, accent colour, dark mode, signature and backup all work.
- [x] Works with no internet connection after the first visit, and can be installed.
- [x] Live at `https://invoicer.shujau.dev`, deployed by the workflow.
- [x] On an Android phone in Chrome: a full invoice can be created, a logo added, a payment recorded and a PDF saved, one-handed, with no sideways scrolling or zooming.
- [x] Works in current desktop Chrome, Edge, Safari and Firefox.
- [x] Fully usable by keyboard; passes an automated accessibility scan with no serious issues.
- [x] No network requests after the app's files have loaded.

---

## 9. Later (not in v1)

- Selectable, searchable text in the PDF saved from a phone (means drawing each template a second time with a PDF library).
- GST-inclusive price entry; several GST rates on one invoice.
- More currencies.
- Payment QR code; "Page 1 of 2" numbering.

---

## 10. Open questions

None. Everything raised so far has been answered.

What is needed from you, and when:


- *Done:* the Save PDF trial (§7), the Phase 5, Phase 8 and Phase 9 phone checks, the Cloudflare DNS record and the domain verification (§5.6), and the Phase 10 release: the custom domain with HTTPS, the check on an Android phone from the installed app, and desktop Safari, Firefox and Edge (2026-12-03).
- *Done 2026-12-03, from the first release after v1:* the open app showed **Update now**, and updating kept the invoice; the signature moving to a new page with the part above it (§5.5) was **checked by hand on an Android phone**.
- *Done 2026-12-03:* saved clients (Phase 11) **checked by hand on an Android phone**: a client saved with a PDF, chosen for a new invoice, and removed with Undo.
- *Done 2026-12-03:* saved items (Phase 12) and the invoice list (Phase 13) **checked by hand on an Android phone**.
- *Done 2026-12-03:* the app **checked by hand on an iPhone**: works, no fixes needed.

---

## 11. References

Looked up on 2026-12-02 to decide which GST fields to offer. MIRA's site blocked direct page reads, so these points come from search summaries of the pages below. The app does not enforce any of it. The default of charging GST on service charge is my best understanding of common practice and is not confirmed by these sources; the switch in §4.5 covers either case.

- MIRA — Tax invoice: https://mira.gov.mv/Pages/View/gsttaxinvoice
- MIRA — GST FAQ: https://mira.gov.mv/Pages/View/FAQ_GST
- MIRA — GST Regulation (consolidated): https://mira.gov.mv/Legislations/View/Goods-and-Services-Tax-Regulation-consolidated
- MIRA — GST Act (consolidated): https://mira.gov.mv/Legislations/View/Goods-And-Services-Act-consolidated
- MIRA — Circular on the TGST rate change (17% from 1 July 2025): https://www.mira.gov.mv/ContentItems/View/circular-issued-changes-to-tgst-rate
- MIRA — Green Tax FAQ: https://mira.gov.mv/Pages/View/FAQ_GreenTax
