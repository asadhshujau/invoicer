# Invoicer — Implementation Plan

**Status:** Approved 2026-12-02. Implementation starts at Phase 0.
**Last updated:** 2026-12-02 (revision 4: share PDF from the phone, GST optional; revision 3: mobile-first; revision 2: Maldives GST, MVR/USD, partial payments, drag reordering, offline, GitHub Pages)
**Repository:** `git@github.com:asadhshujau/invoicer.git`

A beautiful, local-first invoice maker for Maldivian businesses. No login, no server. The invoice sheet on screen is the editor and is also exactly what gets exported to PDF.

---

## 1. Goals and non-goals

### Goals (v1)

- **Mobile-first.** The client will mostly use a phone, so the phone is the main experience and the desktop is the larger version of it, not the other way round.
- Create and edit **one invoice at a time**, directly on the invoice sheet.
- **Always restore the last edited invoice** when the app is opened again.
- **New invoice** clears the old data (with the option to keep the sender's business details).
- **Logos for both parties** with explicit Add / Remove buttons.
- **Maldives GST** data on the invoice: TINs, "Tax Invoice" title, GST rate and amount, zero-rated and exempt lines.
- **MVR and USD**, defaulting to MVR.
- **Payments:** record partial payments, show the balance due, and stamp the invoice **PAID** when it is settled.
- **Export a PDF** that matches the sheet exactly, and from a phone **save it to the device or forward it** through WhatsApp, Viber, Telegram, email or any other app.
- **Works offline** and can be installed like an app, with no server.
- Everything stored in the browser. Nothing leaves the device.
- An interface that is intuitive, modern and polished, in light and dark mode.

### Non-goals (v1)

- Accounts, sync, sharing links, emailing invoices.
- An invoice list / history (designed for, not built — see §5.4).
- Saved client address book, product catalogue.
- GST-inclusive price entry; more than one GST rate on a single invoice.
- Receipts, credit notes, debit notes, quotes.
- Currencies other than MVR and USD.
- A Dhivehi interface (Dhivehi text typed into the invoice is supported — see §4.9).

---

## 2. Decisions

### Confirmed with you

| Topic | Decision |
| --- | --- |
| PDF export | **The app builds a real PDF file** that can be saved to the phone or handed to the share sheet (WhatsApp, Viber, Telegram, email). Browser **Print** stays available as a second option. This replaces the earlier print-only decision, which could not hand a file to other apps (see §4.6). |
| Editing model | Edit directly on the invoice sheet. Settings live in a slim side panel. |
| New invoice | Confirm dialog with a **Keep my business details** checkbox, ticked by default. |
| Currency | **MVR and USD only, default MVR.** |
| Tax | **Maldives GST, default 8%, with a "No GST" option** for businesses it does not apply to (see §4.4). |
| Hosting | **GitHub Pages**, deployed by a GitHub Actions workflow. |
| Primary device | **Phone, both iPhone and Android.** Designed and tested phone-first in every phase (see §4.2). |
| Extras in v1 | Accent colour + templates, backup file export/import, signature, dark mode, **partial payments**, **drag-and-drop row reordering**, **offline / installable app**. |
| Small extras in v1 | Auto-numbering, payment-terms presets, undo on destructive actions, keyboard shortcuts. |

### My defaults — say the word if you want any changed

| # | Topic | Default | Why |
| --- | --- | --- | --- |
| D1 | Storage | **IndexedDB** for invoices and images, **localStorage** only for the theme preference | Logos and signatures are binary and can exceed localStorage's ~5 MB limit; IndexedDB stores them as Blobs, and an `invoices` store makes multi-invoice a small step later. Theme lives in localStorage because it must be read synchronously before first paint to avoid a flash. |
| D2 | GST options | **8% by default** (confirmed), with a one-click switch to **No GST**, Tourism sector (17%) or a custom rate | The rate is stored on the invoice and editable, so a future rate change needs no new release. |
| D3 | Price entry | Prices are entered **excluding GST**; GST is added in the totals | Matches the "value excluding GST + GST + total" layout a tax invoice needs. |
| D4 | Service charge and GST | Service charge is optional and off by default. When on (default 10%), **GST is calculated on the price plus service charge** | This is how Maldivian bills are normally computed. **Needs confirming with the client's accountant** — I could not verify it from an official source. |
| D5 | Discount | One optional invoice-level discount, percentage or fixed amount, applied before service charge and GST | |
| D6 | USD invoices | Optional "Show MVR equivalent" with a hand-entered exchange rate, printing the GST and total in MVR as well | GST returns are filed in MVR. I found no rule that the invoice itself must show it, so it is optional. No live rates: the app makes no network requests. |
| D7 | Page size | A4 by default, US Letter as an option | |
| D8 | Package manager | npm | Already installed. |
| D9 | Interface language | English, left-to-right | |
| D10 | Browser support | **Phones first:** Safari on iPhone and Chrome on Android, current and previous major versions. Then desktop Chrome, Edge, Safari and Firefox. | |
| D11 | Drag-and-drop | SortableJS behind a small composable | Mature, touch-friendly, no framework lock-in. |
| D12 | Offline | `vite-plugin-pwa` (service worker + web app manifest) | Runs entirely in the browser; GitHub Pages provides the HTTPS it needs. |
| D13 | How the PDF file is made | Each page of the sheet is captured as a high-resolution image and placed in a PDF | It is the only approach that keeps one layout, matches the sheet exactly, and renders Dhivehi (Thaana) text correctly; the PDF libraries that draw text themselves do not handle right-to-left scripts. The cost is in §4.6. |

---

## 3. Tech stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Build | Vite | Latest stable at scaffold time. `base: './'` so the same build works on a GitHub Pages project path or a custom domain. |
| Framework | Vue 3, `<script setup lang="ts">`, Composition API | |
| Language | TypeScript, `strict` + `noUncheckedIndexedAccess` | |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` | Tokens in `@theme`; `print:` variant and container queries are built in. |
| State | Pinia | One store for the current invoice. |
| IndexedDB | `idb` | Tiny promise wrapper. |
| Validation | `valibot` | Validates backup files and stored records before they reach the store. |
| Accessible primitives | Reka UI (headless) | Dialog, Popover, Switch, Tooltip, Toast, Menu. Styled by us. |
| Drag and drop | `sortablejs` | Wrapped in `useSortableRows`. |
| Offline | `vite-plugin-pwa` | Precaches the whole app; update prompt instead of silent reload. |
| PDF file | `jspdf` plus one page-capture library | The capture library is chosen in the Phase 5 trial between `html2canvas-pro` and `modern-screenshot`, whichever is reliable on both iPhone and Android. Both are loaded only when exporting. |
| Sharing | Web Share API (built into the browser) | Opens the phone's own share sheet with the PDF attached. No dependency. |
| Icons | Lucide | |
| Fonts | Self-hosted via Fontsource: Inter Variable (interface and sheet), one serif for the Classic template, Noto Sans Thaana as a fallback for Dhivehi text | No CDN: works offline and makes no third-party requests. |
| Unit tests | Vitest, `@vue/test-utils`, `fake-indexeddb` | |
| End-to-end tests | Playwright | Includes phone-sized runs, checks on the generated PDF (page count, page size), print-media checks and an offline check. |
| Quality | ESLint (flat config: `typescript-eslint`, `eslint-plugin-vue`), Prettier + Tailwind plugin, `vue-tsc` | |
| Deploy | GitHub Actions → GitHub Pages | Runs typecheck, lint, tests and build before deploying. |

No router (single screen) and no backend. Any dependency not in this table needs your approval first.

---

## 4. Product design

### 4.1 Screen layout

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

The drawing above is the desktop layout. The phone layout in §4.2 is designed first.

- **Toolbar:** app name, save indicator ("Saving…" / "Saved"), New, Mark as paid, overflow menu (Print, Download backup, Import backup, Load example, Keyboard shortcuts), theme toggle, and the primary **Export PDF** button.
- **Sheet:** a white page with a soft shadow on a neutral canvas, A4 proportions on desktop.
- **Settings panel:** collapsible on desktop, a bottom sheet on phones.

### 4.2 On a phone (the primary experience)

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
│ │⠿ Website design     │ │  each line is a card
│ │  2 × 1,500.00       │ │
│ │            3,000.00 │ │
│ └─────────────────────┘ │
│ [ + Add line ]          │
│ Subtotal       3,000.00 │
│ GST 8%           240.00 │
│ Total (MVR)    3,240.00 │
├─────────────────────────┤
│ [Edit|Preview] [Paid] [Share PDF]  │  bottom bar, thumb reach
└─────────────────────────┘
```

- **One column, no sideways scrolling, no pinching.** The sheet reflows for editing; line items become cards instead of a cramped table.
- **Bottom action bar** within thumb reach: Edit / Preview switch, Mark as paid, and the primary **Share PDF**. New and the less-used actions sit in the top-bar menu.
- **Preview** shows the real page, scaled to fit the screen, exactly as it will export. Editing happens in the comfortable reflowed view; Preview is the proof.
- **Settings** open as a bottom sheet that can be swiped away.
- **Touch targets** are at least 44 px. Row actions that appear on hover on desktop are always visible, or one tap away, on touch.
- **The right keyboard for each field:** numeric keypad with decimal point for quantities and prices, email and phone keyboards where relevant. Text is at least 16 px so iPhones do not zoom in when a field is tapped.
- **The on-screen keyboard never hides the field** being edited or the action bar's primary button.
- **Logos and signature from the phone:** Add logo offers the photo library or camera; the signature is drawn with a finger.
- **Drag to reorder** works by touch, with a press-and-hold on the grip so it never fights with scrolling.
- **Safe areas** (notch, home indicator) are respected, including when installed to the home screen.
- **Sharing:** Share PDF opens the phone's own share sheet with the invoice attached, so it can go to WhatsApp, Viber, Telegram, email or any other installed app, or be saved to the phone (see §4.6).

### 4.2a The invoice sheet

Every text on the sheet is editable in place: it looks like finished text, shows a subtle outline on hover and a clear focus ring when active. Empty fields show a placeholder on screen and **disappear in the PDF**.

| Block | Fields |
| --- | --- |
| Header | Document title, invoice number, invoice date, payment terms, due date, reference / PO number (optional) |
| From (seller) | Logo, business name, address (multi-line), **TIN**, email, phone |
| Bill to (buyer) | Logo, name, address (multi-line), **TIN** (optional), email, phone |
| Line items | Description, optional detail line, quantity, unit price (excluding GST), GST treatment, amount (calculated) |
| Totals | Subtotal, discount, service charge, GST, charges without GST, **Total**, amount paid, **Balance due** (see §4.4 and §4.5) |
| Footer | Notes, payment details (bank account etc.), terms, signature |
| Stamp | PAID stamp with the date, when fully paid |

Line items:

- **+ Add line** below the table; pressing Enter in the last row also adds one.
- **Drag to reorder** using the grip handle at the start of each row (always visible on touch screens, on hover otherwise). Alt+↑/↓ does the same from the keyboard.
- Row actions on hover/focus: duplicate, delete (with undo).
- At least one row always exists.
- Numbers are right-aligned with tabular figures; money inputs accept what people type (`1,200.50`, `1200.5`) and format on blur.

### 4.3 Logos (both parties)

Each party has a logo slot with two explicit buttons:

- **Add logo** — opens the file picker. If a logo is already there, the button reads **Replace logo** and picking a file replaces it.
- **Remove** — removes the logo. Only shown when a logo exists. Followed by an undo toast.

Details:

- Accepts PNG, JPEG, WebP and SVG, up to 5 MB. Anything else gets a clear inline message.
- Raster images are downscaled to a maximum of 800 px on the longest side before storing.
- Dropping or pasting an image onto the slot also works, as a bonus; the buttons remain the primary path.
- The buttons and the empty slot never appear in the PDF.

### 4.4 Maldives GST

What a Maldivian tax invoice carries (from MIRA guidance, see §11), and how the app covers it:

| Required on a tax invoice | In the app |
| --- | --- |
| The words "Tax Invoice", prominent | Document title defaults to **TAX INVOICE** when GST is on, **INVOICE** when it is off. Still editable. |
| Seller's name, address and TIN | Seller block, with a dedicated **TIN** field |
| Buyer's name, address and TIN | Buyer block; TIN is optional because unregistered buyers have none |
| Invoice number | Auto-numbered, see the note below |
| Invoice date | Header |
| Description of the goods or services | Line items |
| Value excluding GST | Subtotal (and per-line amounts) |
| GST charged | **GST 8%** row, showing the rate |
| Total including GST | **Total** row |

GST settings (side panel):

- **GST:** 8% (general sector, the default) · No GST · 17% (tourism sector) · Custom rate. Rates are the ones in force since 1 July 2025; they are stored on the invoice and can be edited.
- **No GST** is a first-class choice, not a workaround: the title becomes INVOICE, the GST rows, per-line treatment and GST checklist disappear, and TIN fields stay available but optional. The choice is remembered with the business details.
- **Per-line treatment:** each line is Standard, **Zero-rated** or **Exempt**. Standard is the default and shows nothing; the other two show a small tag on the line. When an invoice has such lines, the totals show the zero-rated and exempt values on their own rows.
- **Service charge** (optional, default 10%): added after discount; GST is calculated on top of it (D4).
- **Charges without GST** (optional): labelled amounts added after GST, for example Green Tax, which must not have GST charged on it.
- **USD invoices:** optional "Show MVR equivalent" with an exchange rate you type in; prints the GST and the total in MVR underneath (D6).
- **TIN hint:** a quiet note if a TIN is not 13 characters. Never blocks.

**GST checklist** (side panel, never printed): a live list of what a tax invoice needs — seller name, address, TIN; buyer name and address; invoice number; date; at least one described line — with a tick or a gentle "missing" against each. Clicking an item jumps to the field. It advises; it never blocks export.

Calculation order (all in one tested function):

1. Line amount = quantity × unit price.
2. Subtotal = sum of line amounts.
3. Discount, spread across lines in proportion.
4. Service charge on the discounted subtotal, spread the same way.
5. GST = rate × the Standard-rated share of (discounted subtotal + service charge), rounded once.
6. Charges without GST.
7. **Total.**
8. Amount paid and **Balance due**.

**Two things to confirm with the client's accountant before go-live:**

- **Invoice numbering.** MIRA requires a pre-printed or software-generated serial number and has said invoices made in Excel do not qualify. This app generates sequential numbers, but the number is editable and v1 keeps no history of issued invoices. Whether that is acceptable for the client's GST records is their accountant's call. If it is not, the fix is the invoice list in §9 with locked numbering.
- **GST on service charge** (D4).

### 4.5 Payments and the PAID stamp

- A **Payments** area under the totals: **+ Record payment** adds a row with date, amount and an optional note (for example "Bank transfer"). Any number of payments.
- The totals show **Amount paid** and **Balance due** as soon as there is a payment.
- Status is always worked out from the numbers: Unpaid, Partially paid, Paid.
- **Mark as paid** (toolbar) records one payment for whatever is still outstanding, dated today. Once the invoice is settled the button shows **Paid ✓**; clicking it offers **Mark as unpaid**, which removes that settling payment (undoable).
- **PAID stamp:** a rotated rubber-stamp mark with the date of the final payment. It appears on the sheet and in the PDF whenever the balance due is zero, and disappears if the invoice is edited so that money is owed again.
- A payment larger than the balance is flagged inline.

### 4.6 Export to PDF

The app builds a real PDF file itself, so the file can be handed to other apps.

- **Share PDF** (primary button on phones) opens an export sheet showing the finished pages. When the file is ready, two buttons:
  - **Share** — opens the phone's share sheet with the PDF attached: WhatsApp, Viber, Telegram, email, AirDrop, Nearby Share, or any other installed app.
  - **Save to phone** — saves the PDF to the device (Files on iPhone, Downloads on Android).
- **On a computer** the primary button is **Export PDF**, which downloads the file. Share appears as well where the browser supports it.
- **Print** stays in the menu (and on Cmd/Ctrl+P) for sending the invoice to a printer.
- The file is named from the invoice, for example `Tax Invoice INV-0007 - Acme Pvt Ltd.pdf`.
- Long invoices are split into pages by the app: rows never split across pages, the table header repeats, totals stay together, and every page has proper margins.
- Preview, the PDF file and Print all show the same pages.
- Works offline: nothing is uploaded to make the PDF.

**The trade-off, stated plainly.** Each page in the PDF is a high-resolution picture of the sheet. It looks sharp on screen and prints well, and it is the only way to keep one layout and render Dhivehi text correctly. The costs: text in the file cannot be selected or searched, and files are larger (roughly 0.3–1 MB per page). Print from a desktop browser still produces selectable text for anyone who needs that. If selectable text in the shared file becomes a requirement, it means a second, separately drawn layout and belongs in §9.

### 4.7 New invoice

Clicking **New** opens a confirm dialog:

- Explains that the current invoice will be cleared.
- Checkbox **Keep my business details** (ticked by default): seller name, address, TIN, contact, seller logo, signature, currency, GST and service-charge settings, payment details, terms, template, accent colour, page size.
- Link **Download a backup first**.
- On confirm: buyer details, buyer logo, line items, payments, notes, reference and charges are always cleared; the invoice date becomes today; the invoice number advances (`INV-0007` → `INV-0008`).
- If the box is unticked, everything is cleared back to a blank invoice. The invoice number still advances, so numbers are never reused by accident.
- An **Undo** toast is available for about 10 seconds and restores the previous invoice in full.

### 4.8 Offline and install

- After the first visit the app opens and works **with no internet connection**. A service worker stores the app's files in the browser; no server is involved beyond GitHub Pages serving the static files.
- It can be **installed** to the dock, taskbar or home screen and opens in its own window.
- When a new version is published, a toast offers **Update now**; the app never reloads itself mid-edit.
- Installed apps are also less likely to have their stored data cleared by the browser.

### 4.9 Other extras

- **Templates:** Classic, Modern, Minimal. All three are arrangements of the same building blocks, so every field works in every template and switching loses nothing.
- **Accent colour:** preset swatches plus a custom picker. Text on accent backgrounds automatically switches between dark and light for contrast.
- **Dark mode:** follows the system by default, with a toggle. Applies to the app only; the sheet and the PDF are always white.
- **Signature:** draw with mouse, finger or pen, or upload an image. Same Add / Replace / Remove pattern as logos. Optional signer name under the line.
- **Backup:** *Download backup* saves a single `.json` file containing the invoice and its images. *Import backup* validates the file, then replaces the current invoice after confirmation.
- **Auto-numbering:** the trailing number of the invoice number increments on New.
- **Payment terms:** Due on receipt, Net 7, Net 15, Net 30, Custom. Picking one sets the due date; editing the due date switches to Custom.
- **Undo:** deleting a line or payment, removing a logo or signature, Mark as unpaid, and New all offer undo.
- **Keyboard shortcuts:** Cmd/Ctrl+E export PDF, Cmd/Ctrl+P print, Cmd/Ctrl+Enter add line, Alt+↑/↓ move line, Cmd/Ctrl+Backspace delete line.
- **Overdue hint:** if the due date has passed and money is still owed, the toolbar shows a quiet "Overdue" chip (never printed).
- **Load example:** fills the sheet with a sample Maldivian tax invoice so a first-time visitor sees a finished result immediately.
- **Dhivehi text:** names, addresses and descriptions can be typed in Thaana. Fields detect the direction automatically and a bundled Thaana font keeps it looking the same on screen and in the PDF.

### 4.10 Things that were not in the brief but matter

- **Data-loss protection.** Browser storage can be cleared by the user or evicted by the browser (Safari can remove it after 7 days without a visit). The app asks the browser for persistent storage and offers the backup file as the safety net.
- **The data belongs to the web address.** Stored invoices are tied to the site's address. If the app later moves (for example from `name.github.io/invoicer` to a custom domain), existing users must carry their invoice across with a backup file. Choosing the final address before the client starts using it avoids this.
- **Two tabs open.** A second tab editing the same invoice would silently overwrite the first. Tabs notify each other; a background tab reloads the latest data when it becomes active again.
- **Storage unavailable.** If IndexedDB cannot be used (some private modes, full disk), the app keeps working in memory and shows a clear, non-blocking notice that changes will not be kept.
- **Money correctness.** No floating-point money math; see §5.2.
- **Privacy.** No analytics, no remote fonts, no third-party requests. Stated in the app: "Your data stays in this browser."
- **Accessibility.** Full keyboard operation, visible focus, labelled controls, reduced-motion support, WCAG AA contrast in both themes.
- **Multi-page invoices** and **page size** (covered above).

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
  serviceCharge: { rateMilliPercent: number } | null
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
  logoAssetId: string | null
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
- GST presets (General 8%, Tourism 17%) live in one domain file, with the date they took effect.
- One function, `computeTotals(invoice)`, produces every calculated number shown on the sheet: subtotal, discount, service charge, zero-rated value, exempt value, taxable value, GST, extra charges, total, amount paid, balance due, payment status, and the MVR equivalents.
- Paid status is **derived** from payments and the total. It is never stored.

### 5.3 Persistence

IndexedDB database `invoicer`, version 1:

| Store | Key | Contents |
| --- | --- | --- |
| `invoices` | `id` | Invoice records |
| `assets` | `id` | Logo and signature Blobs |
| `meta` | name | `currentInvoiceId`, `lastInvoiceNumber`, `printHintSeen` |

localStorage: `invoicer:theme` only.

Behaviour:

- **Startup:** read `currentInvoiceId` → load → validate → migrate if needed → show. If nothing is stored, start a blank invoice. The sheet renders only after this completes, behind a brief skeleton, so there is never a flash of empty fields.
- **Autosave:** every change is saved after a ~400 ms pause, and immediately when the tab is hidden or closed. The toolbar reflects the state.
- **Images:** stored as Blobs, shown through object URLs that are released when no longer used. Replacing or removing an image deletes the old Blob.
- **New invoice:** the previous record and its unused images are deleted once the undo window closes.
- **Schema changes:** every stored record carries `schemaVersion`. Each change adds a migration step and a test with a fixture of the old shape.
- **Backup file:** `{ app: 'invoicer', schemaVersion, invoice, assets: [{ id, mime, dataUrl }] }`, validated on import and run through the same migrations.

### 5.4 Ready for multiple invoices later

Invoices are already stored by id behind an `InvoiceRepository` (`get`, `put`, `delete`, `list`). v1 keeps exactly one record and points `currentInvoiceId` at it. Adding a list later means: stop deleting on New, add a list screen and a router. No data migration.

### 5.5 Pages, PDF, share and print

The sheet has two renderings built from the same components and the same data:

- **Editing view** — reflows to the screen, shows inputs and controls.
- **Paged view** — read-only, true page size (A4 or Letter in `mm`), split into pages. This single view feeds Preview, the PDF file and Print, so the three can never disagree.

Paging:

- `usePagination` measures the rendered blocks (header, each line item, totals, payments, footer) and assigns them to pages: rows never split, the table header repeats on each page, totals and signature stay together, every page has full margins.
- Each editable field has a plain-text twin used in the paged view, so long text is never clipped and placeholders, controls, drag handles and the GST checklist never appear.
- The sheet's layout uses **container queries, never viewport breakpoints**, so the paged view is identical on a phone and a desktop.

PDF file:

- Each page element is captured as an image at a resolution good for print (about 200 dpi or better, kept within the canvas size limits of phone browsers) and placed on a PDF page of the matching size.
- Fonts and images are fully loaded before capture. The PDF code is loaded only when the export sheet opens, and is part of the offline cache.
- The file is built when the export sheet opens; **Share** and **Save** are enabled once it is ready. Sharing must start from a direct tap, which is why building and sharing are separate steps.

Share and save:

- **Share** uses the Web Share API with the PDF as a file. Where a browser cannot share files (for example desktop Firefox), only Save / Download is shown.
- **Save** downloads the file. On iPhone, where downloads from an installed app can be unreliable, Save goes through the share sheet's "Save to Files".

Print:

- Prints the paged view, one element per printed page, with zero page margin so the browser adds no header or footer text.
- `print-color-adjust: exact` keeps the accent colour and the stamp.

### 5.6 Offline and deployment

- `vite-plugin-pwa` precaches every built file (HTML, JS, CSS, fonts, icons). Nothing is fetched at runtime, so there is no runtime caching to configure.
- Registration uses the **prompt** flow: a new version waits until the user accepts the update toast.
- Web app manifest with name, icons, theme colours, `display: standalone`, and relative `start_url` and `scope`.
- `base: './'` keeps every path relative, so the build works at `name.github.io/invoicer/` and at a custom domain without change.
- `.github/workflows/deploy.yml`: on push to `main` → install → typecheck → lint → unit tests → build → deploy to GitHub Pages. A failing check blocks the deploy.
- One-time setup that only you can do: create the GitHub repository, add it as the remote, and set Pages → Source to "GitHub Actions". The site is public; on a free plan the repository must be public too.

### 5.7 Folder structure

```
src/
  main.ts
  App.vue
  domain/         invoice.ts  money.ts  currency.ts  gst.ts  totals.ts  payments.ts
                  numbering.ts  dates.ts  defaults.ts  checklist.ts
                  schema.ts  migrations.ts  example.ts
  storage/        db.ts  invoiceRepository.ts  assetRepository.ts  prefs.ts  backup.ts
  stores/         invoice.ts  assets.ts  ui.ts
  composables/    useAutosave.ts  usePagination.ts  usePdfExport.ts  useShare.ts  usePrint.ts
                  useTheme.ts  useUndo.ts  useShortcuts.ts  useSortableRows.ts  useAppUpdate.ts
  components/
    app/          AppBar  BottomActionBar  SettingsPanel  GstChecklist  NewInvoiceDialog
                  ExportSheet  SaveIndicator  PaidButton  OverflowMenu  UpdateToast
    paper/        InvoicePaper  PagedInvoice  PartyBlock  LogoSlot  InvoiceMeta  ItemsTable  ItemRow
                  TotalsBlock  PaymentsBlock  NotesBlock  SignatureBlock  PaidStamp
                  templates/  ClassicTemplate  ModernTemplate  MinimalTemplate
    fields/       EditableText  EditableMultiline  EditableMoney  EditableNumber  EditableDate
    ui/           Button  IconButton  Dialog  Popover  Switch  SegmentedControl  Tooltip  Toast
  styles/         main.css  print.css
e2e/
.github/workflows/deploy.yml
```

---

## 6. Design language

- **Feel:** calm, precise, quietly premium. Generous whitespace, a restrained neutral palette, one accent colour, crisp type.
- **Canvas vs sheet:** the app chrome is understated so the sheet is the hero. The sheet looks like paper in both themes.
- **Tax data without the clutter:** TINs sit quietly under each party's name; GST treatment shows only when a line is not standard; optional totals rows appear only when used. A fully compliant tax invoice should still look elegant.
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
| 1 | Domain core | Types, defaults, money math, currency table, GST and totals, payments, numbering, dates, checklist, schema | Unit tests cover rounding at .5, discount + service charge + GST ordering, mixed standard / zero-rated / exempt lines, payments and status, MVR equivalent, numbering edge cases |
| 2 | Persistence | IndexedDB layer, repositories, invoice store, autosave, startup restore, migrations scaffold, storage-unavailable fallback | Reloading the page restores the exact state; tests run against `fake-indexeddb` |
| 3 | Sheet editor | Phone layout first (top bar, bottom action bar, line-item cards, settings bottom sheet), then the desktop layout. Editable fields, header, both parties with TIN, line items with GST treatment, totals, notes — Classic template; save indicator; currency and GST settings | A complete tax invoice can be typed in comfortably with one thumb on a phone, and survives reload |
| 4 | Logos | Image pipeline (validate, downscale, store), logo slots with Add / Replace / Remove for both parties | Logos persist across reload; replace and remove clean up storage |
| 5 | Pages, PDF, share | Paged view and pagination, Preview, PDF file, export sheet with Share and Save to phone, Print, filename, page size | Tests confirm one page for a short invoice and clean breaks for a 40-line one, with no edit controls. **Checked by hand on a real iPhone and a real Android phone**, in the browser and from the installed app: the PDF saves to the phone and arrives intact through WhatsApp, Viber and Telegram. Then desktop Chrome, Safari, Firefox |
| 6 | Payments + Paid | Payments block, amount paid, balance due, Mark as paid / unpaid, PAID stamp | Partial and full payment flows behave as in §4.5; stamp appears in the PDF only when settled |
| 7 | New invoice | Confirm dialog, keep-details logic, auto-numbering, undo | Both checkbox states behave as in §4.7; undo restores everything including images |
| 8 | Extras | Settings panel polish, GST checklist, service charge, charges without GST, MVR equivalent, accent colour, Modern and Minimal templates, dark mode, signature, backup export/import, payment-terms presets, example data | Each works end to end; backup round-trips an invoice with images |
| 9 | Reorder + polish | Drag-and-drop rows, keyboard shortcuts, accessibility pass, motion, empty and error states, multi-tab handling, cross-browser print pass, full pass on real phones | Rows reorder by touch, mouse and keyboard; accessibility scan shows no serious issues |
| 10 | Offline + deploy | Service worker, manifest, icons, update toast, GitHub Actions workflow, production check on the live URL | App loads and works with the network off; install works; the workflow deploys; acceptance checklist in §8 fully ticked |

**Two things to prove first in Phase 5, before building the rest of it:**

1. **Capture and share on real phones.** A short trial, on an iPhone and an Android phone, in the browser and from the installed app: capture a page containing a logo, the stamp, the accent colour and Dhivehi text; build the PDF; share it to WhatsApp, Viber and Telegram; save it to the device. The trial picks the capture library (`html2canvas-pro` or `modern-screenshot`) and settles the resolution. This is the riskiest part of the project, which is why it comes before anything is built on top of it. If neither library is reliable on both platforms, I stop and bring the options back to you.
2. **Pagination accuracy.** Measured page breaks must match what is captured and printed, including after fonts load and with long descriptions.

---

## 8. Acceptance checklist (v1)

- [ ] Opening the app shows the last edited invoice exactly as it was left, including logos, signature and payments.
- [ ] First visit shows a blank, inviting tax invoice in MVR with today's date and `INV-0001`.
- [ ] Every field on the sheet is editable in place and saved automatically.
- [ ] Line items can be added, duplicated, deleted, and reordered by drag, touch and keyboard; totals are always correct.
- [ ] Currency switches between MVR and USD.
- [ ] GST: 8% (default), No GST, 17% and custom all work; zero-rated and exempt lines are excluded from GST and shown separately; service charge and no-GST charges compute as in §4.4.
- [ ] Both parties have a TIN field, and the GST checklist reflects what is missing.
- [ ] Both parties can Add, Replace and Remove a logo with explicit buttons.
- [ ] Partial payments reduce the balance due; settling the invoice shows the PAID stamp on screen and in the PDF.
- [ ] Export produces a PDF file identical to the Preview, sharp when zoomed and printed, with no interface elements, a sensible filename, and clean page breaks.
- [ ] From an iPhone and an Android phone, the PDF can be saved to the device and forwarded through WhatsApp, Viber and Telegram, and opens correctly for the person receiving it.
- [ ] Print produces the same pages.
- [ ] New clears the invoice, honours the keep-details checkbox, advances the number, and can be undone.
- [ ] Templates, accent colour, dark mode, signature and backup all work.
- [ ] Works with no internet connection after the first visit, and can be installed.
- [ ] Deployed to GitHub Pages by the workflow.
- [ ] Fully usable by keyboard; passes an automated accessibility scan with no serious issues.
- [ ] On an iPhone and an Android phone: a full invoice can be created, a logo added and a payment recorded, one-handed, with no sideways scrolling or zooming.
- [ ] Works in current desktop Chrome, Edge, Safari and Firefox.
- [ ] No network requests after the app's files have loaded.

---

## 9. Later (not in v1)

- Invoice list and history with locked sequential numbering; duplicate an invoice.
- Saved clients and saved line items.
- GST-inclusive price entry; several GST rates on one invoice.
- Receipts, credit notes and debit notes.
- More currencies.
- Selectable, searchable text in the shared PDF file.
- Payment QR code; "Page 1 of 2" numbering.
- Dhivehi interface.

---

## 10. Open questions for you

Answered on 2026-12-02: GST defaults to 8% with a No GST option; the repository is `asadhshujau/invoicer` on GitHub Pages; both iPhone and Android are supported, with save-to-phone and forwarding through WhatsApp, Viber and Telegram.

Still open; neither blocks starting:

1. **For the client's accountant:** is an editable, auto-incrementing invoice number without stored history acceptable for their GST records, and is GST charged on service charge (§4.4)?
2. **Custom domain:** the site will live at `asadhshujau.github.io/invoicer/` unless a custom domain is chosen. Best decided before the client starts entering real invoices (§4.10).

---

## 11. References

Looked up on 2026-12-02. MIRA's site blocked direct page reads, so these points come from search summaries of the pages below and should be checked against the current GST Act and Regulation before the client relies on them.

- MIRA — Tax invoice: https://mira.gov.mv/Pages/View/gsttaxinvoice
- MIRA — GST FAQ: https://mira.gov.mv/Pages/View/FAQ_GST
- MIRA — GST Regulation (consolidated): https://mira.gov.mv/Legislations/View/Goods-and-Services-Tax-Regulation-consolidated
- MIRA — GST Act (consolidated): https://mira.gov.mv/Legislations/View/Goods-And-Services-Act-consolidated
- MIRA — Circular on the TGST rate change (17% from 1 July 2025): https://www.mira.gov.mv/ContentItems/View/circular-issued-changes-to-tgst-rate
- MIRA — Green Tax FAQ (no GST on Green Tax): https://mira.gov.mv/Pages/View/FAQ_GreenTax
