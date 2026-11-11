# Maay: Personal OS App (project spec and agent instructions)

Read this whole file before doing anything. Build ONE stage at a time, only when asked. Never add features not listed here.

## 1. Goal
Maay is a personal OS app for one user. Fast, offline-first, minimal, iOS-like. Runs on Windows (browser/installed PWA) and iPhone 11 (Home Screen PWA). All data stored locally. Free tools only.

## 2. Stack (fixed, do not substitute)
- React + Vite + TypeScript (strict)
- Dexie (IndexedDB) for local DB
- vite-plugin-pwa (offline, installable)
- Routing: react-router
- Charts: Apache ECharts (or visx); quiet styling
- Styling: plain CSS variables + CSS modules (no heavy UI kits); Radix primitives allowed for dialogs/sheets/switches
- Fonts (self-hosted via fontsource, so they work offline): Newsreader (titles, big numbers), Inter (small UI text)
- Tests: Vitest for all calculation logic (money, sleep, streaks)
- Later (NOT in v1): sync (Dexie Cloud or Supabase), cloud E2E encryption, live crypto prices (CoinGecko), push notifications

## 3. Global rules
- INR only. Money stored as INTEGER PAISE. Never floats. Display with Indian grouping (₹1,23,456) and dimmed decimals, tabular numerals.
- Every table row: `id` (uuid), `createdAt`, `updatedAt`, `deletedAt` (soft delete). This keeps sync possible later.
- "Day" resets at 4:00 AM local time. Anything logged before 4 AM belongs to the previous day. One helper `logicalDay(date)` used everywhere.
- Week starts Monday.
- Transfers between accounts are never income or expense.
- App must work fully offline. No network calls in v1.
- PIN lock on app open (4-6 digits, hash stored locally, lock after inactivity). It is a screen lock only, not encryption.
- Backup: export all data to JSON, import/restore from JSON, plus an in-app weekly "export your backup" reminder. (iOS may clear PWA data if unused, so this matters.)
- No categories are pre-seeded. User creates them, with a "create new" option inline in forms.

## 4. Modules

### 4.1 Ledger (most important)
Accounts have: name, type, balance (derived from entries + opening balance), `liquid` flag, `inHand` flag, optional goal target.
Types: cash, bank, wallet/UPI, crypto, invested, other_asset, receivable (owed to me), payable (I owe).
- Lent money (receivable) is NOT liquid by default; it counts only if the user flags that account class as liquid.
- Crypto/assets: manual value updates, stored as dated valuation snapshots.
Computed totals (all derived, never stored by hand):
- Cash in hand (accounts with inHand), Online total (bank + wallets), Liquid total (liquid flag), Invested total, Assets total
- Owed to me total, I owe total, net of the two
- Net worth = all assets incl. receivables minus all liabilities
- Daily net-worth snapshot (one row per logical day) for trend chart
People/companies: each has a running balance; entries are in/out, support partial repayments, notes, optional due date. Interest is OUT of v1 (keep optional nullable fields in the schema only).
Transactions: income | expense | transfer, with account, category, note, date.
Goals: optional target per account, shown as progress.

### 4.2 Daily tasks
- User adds tasks manually (e.g. exercise, run, read book, work on project).
- Type per task: done/not-done OR amount-based (e.g. 30 of 45 min). User can mark an amount task fully complete manually.
- Schedule: every day by default, optional weekday picker per task.
- `important` flag per task. Vacation mode (manual toggle): only important tasks count; paused days do not hurt completion % or break streaks.
- Completion log table (task, logicalDay, value, completed).
- Graphs: monthly progress per task, streak heatmap, overall monthly trend.

### 4.3 To-do
One-off tasks: optional date, time, reminder; priority; edit; postpone (log every postponement with old/new date). Overdue and due-today surface on dashboard. Reminders are in-app only in v1.

### 4.4 Sleep
- "Going to sleep" button starts a session; "Wake up" ends it. Times editable the next day. Also manual entry and naps.
- Fields: bedtime, wake time, quality (1-5), isNap.
- Computed in logic layer (not shown as clutter): duration, cycles = duration/90min, daily total incl. naps, sleep debt vs 7.5h, oversleep flag (>9h), "night core met" (>=6h night sleep), consistency score from variance of bedtime/wake times.
- Targets: 7.5 to 9h daily total; at least 6h at night.
- Charts: weekly and monthly duration, consistency, cycles.

### 4.5 Calendar and Reports
- Minimal month view + agenda: to-do dates, payment due dates, daily-task completion dots.
- Monthly report: income vs expense, net-worth change, task completion, sleep averages.

### 4.6 Dashboard (home)
Fixed layout (no customization in v1). Designed for function; inspired by references, not copied:
- Hero: Net worth (charcoal card) with nested white card for Liquid cash, split in-hand / online
- Today's tasks: progress ring, streak, vacation toggle
- Last night's sleep: duration, cycle bar
- Overdue / upcoming to-dos
- Owed to me / I owe
- Week strip, small net-worth trend chart
- Bell with alert badges, global search
Each card opens its section.

## 5. Design system
iOS-like, minimal, aesthetic, never "AI-looking". No glass blur, no gradients, no emoji icons. Solid surfaces, soft shadows, large rounded corners.
| Token | Value |
|---|---|
| canvas | #F4F1EC (warm off-white) |
| card | #FFFFFF |
| cream | #E9E3D8 (chips, inactive tabs, icon circles) |
| charcoal | #2A2724 (hero cards, sidebar, primary buttons, active tab, highlighted chart bar) |
| text | charcoal + muted warm grey |
| status | muted green (in/good), muted red (out/overdue) only |
Typography: Newsreader for large titles, headings, big money numbers; Inter for labels/rows/chips/tabs. Tabular numerals for money. One spacing scale (4/8/12/16/24/32), one radius scale.
Charts: cream bars, current/selected bar charcoal with small tooltip.
Layout: Desktop = dark rounded sidebar + search bar + widget grid (payflow-style). iPhone = bottom tab bar with centre action button, large collapsing titles, grouped lists, bottom sheets for forms. Respect safe-area insets. Light canvas with dark hero cards; dark mode later.
Motion: quick subtle transitions only (press states, page change, ring/bar fill). Keep fast on iPhone 11.

## 6. Build stages (do ONLY the stage asked)
1. Foundation: project setup, PWA, fonts, design tokens, base components, navigation, Dexie schema, PIN lock, backup/restore, dashboard shell with placeholder data
2. Ledger (accounts, flags, totals, people, transactions, goals) + unit tests
3. Daily tasks, then To-do
4. Sleep
5. Calendar and Reports
6. Dashboard wired to live data
7. Later: sync, encryption, live prices, push

## 7. Working rules for the agent
- Keep each response small: edit only needed files, no rewriting unrelated code.
- After each stage: run build + tests, fix errors, then list what was done and stop.
- Put all calculation logic in pure functions under `src/logic/` with Vitest tests.
- Do not add dependencies beyond section 2 without asking.
- Commit after each stage.
