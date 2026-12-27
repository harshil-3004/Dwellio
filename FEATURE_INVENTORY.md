# Dwellio — Complete Feature Inventory (Phase 1 Audit)

> **Branch:** `ui-redesign` (branched from `Developmet` at `3369866`)  
> **Scope:** Full read-only audit of frontend (`app/`), PWA assets (`app/public/`), backend API (`backend/src/routes/`), and real-time layer (`backend/src/socket/index.js`).  
> **Code changes in Phase 1:** None (documentation only).

---

## 0. Audit Notes & Tech Stack Snapshot

### Current Stack
- **Frontend (`app/`):** React 19.2.8, Vite 8.3.0, Tailwind CSS v4.3.5 (`@tailwindcss/vite`), React Router DOM 7.18.3, Framer Motion 13.2.0, Lucide React 1.45.0, `qrcode` 1.5.4, `socket.io-client` 4.8.3, `oxlint` 1.81.0.
- **Backend (`backend/`):** Node.js (ESM), Express 4.21, MongoDB / Mongoose 8.6, Socket.IO 4.7.5, JWT + bcryptjs, `express-validator` 7.2, `nodemailer` 10.6.1, `web-push` 4.0.0.
- **Fonts & Theme:** Manrope (Google Fonts), light/dark CSS variable themes (`:root` / `.dark`), Ivory/Cream/Forest/Terracotta palette.
- **Note on Skills:** `frontend-design`, `gsap-*`, and `three-js` skills are present in `.agents/skills/`. The `impeccable` skill mentioned in the prompt is **not installed** in this workspace.
- **Note on Dependencies (for Phase 2 approval):** Neither `gsap` nor `three` is currently installed in `app/package.json` (`framer-motion` is installed). Per rules, we will ask before installing `gsap` / `three` in Phase 2.
- **Note on Existing Git Working Tree:** `.gitignore` had an unstaged modification adding `.agents` and `skills-lock.json` before this audit; left untouched.
- **Minor Pre-existing Quirks Noted (UI Redesign will preserve behavior / flag for awareness):**
  1. `Profile.jsx` displays Version `1.1.0` while `app/package.json` lists `1.0.0`.
  2. `Onboarding.jsx` renders the `invitePreview` banner in both `create` and `join` modes.
  3. `ErrorBoundary` and `404` route exist directly in `App.jsx`.
  4. `Home.jsx` has its own `Create Flat` / `Join with Code` modals (in addition to `Onboarding.jsx` and `People.jsx`).
  5. `People.jsx` has both legacy inline `Announcement` polls (`POST /announcements/:id/vote`) and the dedicated `PollsPanel` (`GET/POST /polls`). Both MUST be preserved.
  6. `app/src/utils/styles.js` holds shared Tailwind class presets (`ui`).
  7. `backend/src/routes/auth.routes.js` & `household.routes.js` support `avatar`, `color`, etc. (not all exposed in UI forms yet).
  8. `DEV`-only notification testing UI is gated by `import.meta.env.DEV` (button on `Home`, row in `Profile`, simulator in `NotificationCenter`, `TestNotificationModal`).

---

## 1. Routes & Navigation

### 1.1 Route Table (`app/src/App.jsx`)
| Path | Guard | Shell | Screen | Query Params / Behavior |
|---|---|---|---|---|
| `/login` | Public | Standalone | `Login` | Optional `?code=` forwarded to `/onboarding?code=...` or `/signup?code=...` |
| `/signup` | Public | Standalone | `Signup` | Optional `?code=` forwarded to `/onboarding?code=...` or `/login?code=...` |
| `/forgot-password` | Public | Standalone | `ForgotPassword` | None |
| `/reset-password` | Public | Standalone | `ResetPassword` | Optional `?token=` pre-fills token input |
| `/join` | Public | Redirect | `JoinRedirect` | Reads `?code=`, persists to `sessionStorage['dwellio_pending_invite']`, redirects authed → `/onboarding?code=`, unauthed → `/signup?code=` |
| `/onboarding` | `ProtectedRoute` | Standalone | `Onboarding` | Optional `?code=` (or `sessionStorage['dwellio_pending_invite']`); auto-redirects to `/` if `hasHousehold && mode !== 'created_success'` |
| `/` | `ProtectedRoute` | `AppShell` | `Home` | Dashboard |
| `/expenses` | `ProtectedRoute` | `AppShell` | `Expenses` | Ledger, balances, settlements, recurring, insights |
| `/bills` | `ProtectedRoute` | `AppShell` | `Bills` | Bills & recurring utilities + trends |
| `/rent` | `ProtectedRoute` | `AppShell` | `Rent` | Monthly rent config, pro-rating cycles, stay dates, deposits |
| `/meals` | `ProtectedRoute` | `AppShell` | `Meals` | Daily attendance, cook count, menu & notes, proportional bill split |
| `/chores` | `ProtectedRoute` | `AppShell` | `Chores` | Tasks, rotation, fairness leaderboard |
| `/shopping` | `ProtectedRoute` | `AppShell` | `Shopping` | Shared grocery list, claims, frequent items, cart checkout |
| `/calendar` | `ProtectedRoute` | `AppShell` | `Calendar` | Unified month calendar for bills, chores, recurring expenses, meals |
| `/people` | `ProtectedRoute` | `AppShell` | `People` | Household info, members, invites, away mode, polls, announcements, house rules |
| `/profile` | `ProtectedRoute` | `AppShell` | `Profile` | Account, UPI, password, smart settlement, notifications, push, theme, privacy/export, delete account, PWA info, feedback, logout |
| `*` | Public | `AppShell` (or standalone if matched? Note: currently `isAuthPage` is false for `*`, so rendered inside `AppShell`) | Not Found | Links back to `/` |

### 1.2 Navigation Chrome (`app/src/components/layout/AppShell.jsx`)
- **Desktop Sidebar** (`md:flex`, `w-[200px]` sticky):
  - Brand wordmark: `dwellio`
  - Nav links: `Home`, `Expenses`, `Bills`, `Rent`, `Meals`, `Chores`, `Shopping`, `Calendar`, `People`
  - Button: `Notifications` (with unread badge count) → toggles `NotificationCenter` drawer
  - Bottom link: Profile avatar initial + user name → `/profile`
- **Mobile Bottom Nav** (`flex md:hidden`, fixed bottom, safe-area inset):
  - Primary tabs: `Home`, `Expenses`, `Bills`, `Chores`
  - `More` button (shows terracotta dot if `unreadCount > 0`) → opens **More Drawer Sheet**
- **Mobile More Drawer Sheet** (bottom sheet modal):
  - Header: `Household & Account`, Close (`X`) button
  - Grid buttons: `Rent`, `Meals`, `Shopping`, `Calendar`, `People`, `Profile`, `Alerts` (with unread badge → opens `NotificationCenter`)
- **Global Persistent Overlays:**
  - `ErrorBoundary` (in `App.jsx`)
  - `OfflineBanner` (fixed top, shows offline/cached or syncing queued count)
  - `NotificationCenter` (right slide-over drawer + top floating activity toast)
  - `ToastProvider` (fixed top-right stack of success/error/info/warning toasts, click to dismiss)
  - `InstallPrompt` (bottom floating banner + browser-specific install guide modal)

---

## 2. Global Contexts & State Features

### 2.1 `AuthContext` (`app/src/context/AuthContext.jsx`)
- Persists `dwellio_token`, `dwellio_user`, `dwellio_theme` in `localStorage`.
- Verifies token on mount via `GET /auth/me`.
- Listens for `window` event `dwellio:unauthorized` (dispatched by `api.js` on non-login/register 401) → logs out user.
- Actions: `login`, `signup`, `logout`, `forgotPassword`, `resetPassword`, `updateProfile`, `changePassword`, `deleteAccount`, `refreshUser`.
- Applies `dark` class on `document.documentElement`.

### 2.2 `HouseholdContext` (`app/src/context/HouseholdContext.jsx`)
- Manages: `household`, `houseRules`, `members`, `expenses`, `recurringExpenses`, `settlements`, `balances`, `settlementPlan`, `chores`, `bills`, `shopping`, `meals`, `mealSummary`, `activity`, `announcements`, `awayPeriods`, `loading`, `hasHousehold`, `error`.
- **Offline Snapshot Cache:** `localStorage['dwellio_offline_snapshot_<userId>']` stores full domain payload; used when offline or server unreachable.
- **Offline Action Queue:** `localStorage['dwellio_offline_queue_<userId>']` queues `shopping_add`, `shopping_toggle`, `chore_toggle`; replayed automatically on `window.online`, dispatching `dwellio:queue-updated`.
- **Coalesced Refresh Timers:** 80ms debounce for ledger (`balances`, `settlementPlan`, `activity`) and `activity`.
- **Custom Window Events:** `dwellio:expense-disputed`, `dwellio:expense-comment-created`, `dwellio:expense-comment-updated`, `dwellio:expense-comment-deleted`, `dwellio:queue-updated`.
- **Socket.IO Sync Listeners:** See Section 6.2.

### 2.3 `NotificationContext` (`app/src/context/NotificationContext.jsx`)
- Manages `notifications`, `unreadCount`, `isOpen`, `activeToast`, `socket`, `nativePermission`, `pushSupported`, `pushSubscribed`.
- Socket.IO client connecting to `API_BASE` origin with `{ auth: { token }, transports: ['websocket', 'polling'] }`.
- Syncs `Notification.permission` on `window.focus`.
- Web Push subscription management (`subscribeToPush`, `unsubscribeFromPush`, VAPID public key conversion).
- Sends native OS notification via ServiceWorker `showNotification` (fallback to `new window.Notification`).
- `DEV`-only simulated activity presets (`expense_groceries`, `expense_wifi`, `chore_assign`, `chore_complete`, `shopping_add`, `shopping_bought`, `bill_paid`, `announcement`).

### 2.4 `PWAContext` (`app/src/context/PWAContext.jsx`)
- Detects standalone mode via `(display-mode: standalone)`, `navigator.standalone === true` (iOS), `android-app://` referrer, `(display-mode: fullscreen)`.
- Sets `html.is-standalone` and `data-display-mode="standalone"|"browser"`.
- Captures `beforeinstallprompt`, listens for `appinstalled`, exposes `promptInstall()`.

### 2.5 `ToastContext` (`app/src/context/ToastContext.jsx`)
- Exposes `toast.success`, `toast.error`, `toast.info`, `toast.warning` (default 3000ms auto-dismiss, click to dismiss).

---

## 3. Screen-by-Screen Audit

### 3.1 `Login` (`/login`)
- **Elements:** Brand wordmark `dwellio`, heading `Welcome back`, subtitle `Sign in to your household`.
- **Form Fields:**
  - `Email` (`#login-email`, `type="email"`, `autoComplete="email"`, `autoFocus`)
  - `Password` (`#login-password`, `type="password"|"text"`, `autoComplete="current-password"`) + show/hide eye toggle button (`aria-label`).
- **Buttons / Links:**
  - `Forgot password?` → `/forgot-password`
  - `Sign in` submit button (loading state: `Signing in...`, disabled while loading)
  - `Create one` → `/signup` (preserves `?code=`)
- **Validation:** Email required; Password required (client); email format & non-empty password (backend).
- **Error State:** Red inline alert box for `localError || error`.
- **Post-login Routing:** If `!user.household || codeParam` → `/onboarding` (with `?code=`), else → `/`.

### 3.2 `Signup` (`/signup`)
- **Elements:** Brand wordmark, heading `Create your account`, subtitle `Join Dwellio to manage your shared home`.
- **Form Fields:**
  - `Full Name *` (`#signup-name`, `autoFocus`)
  - `Email *` (`#signup-email`, `type="email"`, `autoComplete="email"`)
  - `Password *` (`#signup-password`, `type="password"|"text"`, `autoComplete="new-password"`) + show/hide toggle
  - `Confirm Password *` (`#signup-confirm-password`, mirrors `showPassword`, `autoComplete="new-password"`)
- **Buttons / Links:**
  - `Create account` submit (loading: `Creating account...`)
  - `Sign in` → `/login` (preserves `?code=`)
- **Validation (`noValidate` custom):**
  - Name: required, 2–50 chars
  - Email: required, regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
  - Password: required, min 8 chars
  - Confirm password: required, matches password
  - Per-field inline error text + danger border, cleared on change
- **Error State:** Animated red server error banner.
- **Post-signup Routing:** `/onboarding` (preserves `?code=`).

### 3.3 `ForgotPassword` (`/forgot-password`)
- **Elements:** Brand wordmark, heading `Reset password`, subtitle `We'll send you a link to reset your password`.
- **Form Fields:** `Email` (`#forgot-email`, `type="email"`, `autoFocus`).
- **Buttons / Links:** `Send reset link` (loading: `Requesting...`), `Back to sign in` → `/login`.
- **Success State:** Two variants depending on `result.emailConfigured`:
  - `true` (📬 `Check your email`): confirmation message + `Back to sign in`.
  - `false` (🔐 `Reset Token Generated`): SMTP-unconfigured instructions + `Enter Reset Token` → `/reset-password` + `Back to sign in`.
- **Validation / Error:** Email required; red inline error box.

### 3.4 `ResetPassword` (`/reset-password`)
- **Form Fields:**
  - `Reset Token` (`#reset-token`, prefilled from `?token=`)
  - `New Password` (`#reset-password`, with show/hide toggle)
  - `Confirm New Password` (`#reset-confirm`)
- **Buttons / Links:** `Reset password` (loading: `Resetting...`), `Back to sign in` → `/login`.
- **Validation / Error:** Token required; new password ≥ 8 chars; passwords match; red inline error box.
- **Success:** Toast `Password reset successfully! Please sign in.` → `/login`.

### 3.5 `Onboarding` (`/onboarding`)
- **Header:** Brand wordmark, `Sign out` button (`LogOut` icon → logs out & `/login`).
- **Modes (animated `AnimatePresence`):**
  1. `choose`: Badge `Welcome to Dwellio`, greeting with user name, two cards:
     - `Create a Household` (`Admin` badge) → switches to `create`
     - `Join a Household` (`Member` badge) → switches to `join`
  2. `create`: `Back` button, invite preview banner (if `codeParam`), error banner, form:
     - `Household / Flat Name *` (`#create-flat-name`, required, max 80 backend, `autoFocus`)
     - `City / Neighborhood (optional)` (`#create-location`, max 120 backend)
     - `Full Address (optional)` (`#create-address`, max 250 backend)
     - Submit: `Create Household` (disabled if empty/submitting; loading: `Creating household...`)
  3. `join`: `Back` button, invite preview banner (`valid` / `expired` / `invalid`), error banner, form:
     - `Invite Code *` (`#join-code`, centered bold tracking, required, `autoFocus`)
     - Submit: `Join Household` (loading: `Joining flat...`)
     - Clears `sessionStorage['dwellio_pending_invite']` on success → `/`
  4. `created_success`: Check badge, `<name> is ready!`, short invite code display + `Copy` button (copied feedback 2s), QR code (`220px` generated for `/join?code=<code>`), `Copy Shareable Link` button, `Go to Dashboard` → `/`.
- **Validation / API:** `GET /households/invite-preview?code=`, `POST /households`, `POST /households/join`.

### 3.6 `Home` (`/`)
- **Header:** Greeting (`Good morning/afternoon/evening, <user>`), title `Here's what's happening at home.`, actions:
  - `Test` button (`DEV` only → opens `TestNotificationModal`)
  - Notification Bell button (unread badge, `9+` cap → toggles `NotificationCenter`)
  - Profile Avatar button → `/profile`
- **States:**
  - **Loading:** 2 `SkeletonCard` placeholders.
  - **Error (no household):** Card `Could not load your household` + error message + `Retry` button (`refetchAll`).
  - **Empty (no household):** Welcome card + `Create Flat` button + `Join with Code` button.
- **Dashboard Widgets (when `hasHousehold`):**
  - Household chip button (short name badge, name, member count) → `/people`.
  - Balance summary banner (only shown when `youOwe > 0`): `You owe`, rounded `₹` amount, `View` → `/expenses`.
  - Upcoming bill card (first `due-soon`, else `overdue`, else non-`paid`): name, amount, due text (`Overdue by Xd` / `Due today` / `Due tomorrow` / `in X days`) → `/bills`.
  - `Today's chores` card: `See all` → `/chores`, toggleable chore rows (circle check, label with strikethrough, `You` or assignee name). Empty text: `Nothing needs doing today ✓`.
  - `Shopping list` card (only shown when `pendingShopping.length > 0`): `See all` → `/shopping`, up to 5 item chips (`label + quantity`), `+N more` pill, dashed `+ Add item` button → `/shopping`.
  - `Today's meals & cook count` card: total plates marked IN today or prompt → `/meals`.
  - `Quick actions` grid (2 col mobile / 4 col `>=380px`): `Add expense` (`/expenses`), `Pay bill` (`/bills`), `Meals` (`/meals`), `Add item` (`/shopping`).
  - `Recent activity` card (only shown when `activity.length > 0`): up to 5 items with avatar, text, relative time.
- **Modals:**
  - `Create a New Flat`: `Flat / House Name *`, `Short Code (2–5 letters)` (`maxLength=5`, uppercased), `Location / City`, submit `Create Household`.
  - `Join an Existing Flat`: `Invite Code *`, submit `Join Household`.
  - `TestNotificationModal` (`DEV` only).

### 3.7 `Expenses` (`/expenses`)
- **Header:** Title `Expenses`, subtitle `Household money ledger`, buttons: `Insights` (`BarChart3`), `Recurring (N)` (`Repeat`), `Add` (`Plus`).
- **Balance Summary Cards (2-col grid):**
  - `You owe` (terracotta, tap → `BalanceModal`)
  - `You're owed` (success green, tap → `BalanceModal`)
- **Search, Filters & Pagination:**
  - Search input (`Search expenses, category, or notes...`, debounced 220ms server query)
  - `Filters` toggle button (`SlidersHorizontal`, highlights active)
  - Date preset chips: `All time`, `This month`, `Last month`, `Custom` (reveals `From` / `To` date inputs)
  - Collapsible filter panel: `Paid by` select (`Any payer` / members), `Includes member` select (`Any member` / members)
  - Horizontal scrollable category chips: `All`, `Rent`, `Groceries`, `Utilities`, `Internet`, `Food`, `Household`, `Transport`, `Other` (colored icons)
  - Filtered summary bar: count, `Total: ₹...`, `Clear` button (shown when filters active)
  - `Load more (X of Y)` pagination button (limit 20/page via `paginated=1`)
- **Expense List Cards:**
  - Clickable card (`role="button"`, `tabIndex=0`, Enter/Space support) → opens `ExpenseDetailModal`
  - Shows: payer `Avatar`, title, `CategoryBadge`, `Disputed` badge (if disputed), comment count (`MessageSquare`), receipt icon (if attached), `Paid by ... · date · time`, total amount, net share (`+you get` / `-your share` / `not involved`), chevron
  - Footer strip: participant share pills (`You · ₹X` or `Name · ₹X`), plus `Edit` & `Delete` icon buttons (if `canModifyExpense`: Admin, creator, or payer)
- **Empty State:** `No expenses found` + `Add expense` CTA.
- **Loading State:** `Filtering...` indicator in summary bar.
- **Modals on `Expenses`:**
  1. **`ExpenseFormModal` (Add / Edit):**
     - Fields: `Description` (max 100 backend), `Amount` (`₹`, `type="number" step="0.01"`), `Category` icon chips, `Expense Date` (`YYYY-MM-DD`), `Notes`, `Attach/Replace receipt photo` (canvas-compressed JPEG/PNG data URL + preview + `Remove`), `Paid by` chips, `Split Method` chips (`= Equally`, `₹ Exact Amounts`, `% By Percentage`, `⚖ By Shares / Parts`), `Participants` toggle chips.
     - Away-Mode auto-preset banner: shows skipped away members & `Include all` override button when category has skip-away rule enabled; note when away members kept included.
     - Dynamic split editors:
       - Equal: calculated per-person amount banner.
       - Exact: per-member `₹` input + running `₹X / ₹Y` total indicator.
       - Percentage: per-member `%` input + `₹` preview + `Split % evenly` button + running `X% / 100%`.
       - Shares: per-member `−`/`+` stepper & numeric input + `₹` & `%` preview + `1 part each` button + total parts.
     - Validations: title required; amount > 0; ≥1 participant; non-negative exact/pct; exact sum === total (paise-exact); pct sum within ±0.05 of 100; ratio total > 0.
     - Submit: `Add expense` / `Save changes`.
  2. **`ExpenseDetailModal`:**
     - Header card: title, `CategoryBadge`, `Disputed` badge, description, total amount, status pill (`Settled Up` / `Active in Ledger`).
     - Attached receipt image preview (if present).
     - Role banner: payer (`Flatmates owe you...`), participant (`Your share is...`), or non-participant.
     - 2×2 metadata grid: `Paid By`, `Date & Time`, `Split Method` (count), `Added By`.
     - `Participant Shares` list with avatar, payer tag, net owed/gets subtitle, amount, `%`.
     - Embedded **`ExpenseCommentsSection`** (`app/src/components/expenses/ExpenseCommentsSection.jsx`):
       - Dispute banner (if disputed: who/reason + `Resolve` button for Admin/creator/payer).
       - `Flag as disputed` inline form (Admin/creator/payer/participant): optional reason input (max 300), `Cancel`, `Flag dispute`.
       - Comments thread (`Comments (N)`): live-updated via window events from Socket.IO; author can inline `Edit` (`Check`/`X`) and `Delete`; add comment form (`Write a comment...`, max 1000, `Send` button).
       - Loading/empty states: `Loading comments...`, `No comments yet...`.
     - Footer actions: `Edit`, `Delete` (if `canModify`, else explanatory text), `Close`.
  3. **`RecurringExpensesModal`:**
     - Add form: `Title` (max 100), `₹ Amount`, `Category` select, `Split type` select (`equal` | `shares`), per-member weight inputs (if `shares`), frequency chips (`weekly`, `monthly`, `yearly`), `Schedule` button.
     - List: title, category, amount, frequency, splitType, next due date, `Log now` (`trigger`), `Pause`/`Resume` (`toggle`), `Delete`.
     - Empty: `No recurring expenses scheduled yet.`
  4. **`ExpenseInsightsModal`:**
     - Hero card: `Total Active Ledger`, expense & member count, `Export CSV` button.
     - `Spending by Category` progress bars with `%` & colored bars.
     - `Contributions by Payer` 2-col grid.
  5. **`BalanceModal`:**
     - Segmented tabs: `Active balances` | `Settlement history (N)`.
     - **Active balances tab:**
       - `Net balance` summary card.
       - `You owe` list: each row clickable → `BalanceExplainModal`, plus `Settle ₹X` button → `SettleModal`.
       - `Owed to you` list: each row clickable → `BalanceExplainModal`.
       - `Smart Settlement` card: toggle switch (`role="switch"`), savings badge, preview up to 3 transactions (clickable if involves current user → `BalanceExplainModal`), `View & settle plan` button → `SmartSettlePlanModal`.
     - **Settlement history tab:**
       - Proof screenshot viewer (inline panel with `Close`).
       - Settlement rows: `from paid to`, date/time/note, `Proof` button (if attached), payment method pill, amount, `Delete` button (Admin, creator, from, or to).
       - Empty: `No settlements recorded yet.`
  6. **`BalanceExplainModal`** (`app/src/components/expenses/BalanceExplainModal.jsx`):
     - Loading (`Calculating paisa-by-paisa ledger...`), error state.
     - Direct shared balance summary + `Exact match` check badge.
     - `Smart Settlement Netting` explanation card (when enabled & differs from direct): reason text, your net vs counterparty net, underlying direct debts being netted.
     - Chronological `Direct ledger history (N)` scrollable list: title, `CategoryBadge`, `Disputed` badge, date/time, payer or payment method/note, delta `+/-₹`, running balance.
  7. **`SettleModal`:**
     - Counterparty avatar & outstanding debt.
     - `Amount to pay` input + `Settle full amount` button. Validations: > 0, ≤ maxAmount (paise-exact).
     - `Payment method` chips: `UPI`, `Cash`, `Bank Transfer`, `Other`.
     - UPI deep-link banner (when `method === 'UPI'` and recipient has `upiId`): `Pay ₹X via UPI` (`upi://pay?...`).
     - Optional `note` input + `Attach/Change payment proof` image upload + preview + `Remove`.
     - Buttons: `Cancel`, `Confirm ₹X`.
  8. **`SmartSettlePlanModal`:**
     - Role-specific description (`Admin` executes all; `Member` executes only transactions involving self).
     - Proposed transactions list (dims non-actionable rows for members).
     - `Payment method` chips (if actionable > 0).
     - Ledger-only disclaimer note.
     - Buttons: `Cancel`, `Confirm plan` / `Confirm my N payment(s)`.
  9. **Confirm Dialogs:** `Delete expense?`, `Delete settlement?`.

### 3.8 `Bills` (`/bills`)
- **Header:** Title `Bills`, subtitle `Household bills & recurring payments`, `Add bill` button.
- **Summary Grid:** `Total upcoming due` hero card (with count), `Settled this month`, `Active Bills`.
- **Monthly Bill Trend Card** (when `trends.length > 0`): Bar chart of last 6 cycles from `GET /bills/trends`.
- **Tabs & Search:** `Upcoming (N)`, `Paid (N)`, `All (N)`; search input (`Search bills or payer...`).
- **Bill Cards:**
  - Left border accent for `overdue` (red) and `due-soon` (terracotta); dimmed for `paid`.
  - Icon, name, status badge (`Paid` / `Overdue by Xd` / `Due in Xd` / `Due <date>`), recurrence badge (`weekly`/`monthly`/`quarterly`/`yearly`), `Amount needed` badge (variable bills), responsible payer avatar/label, amount (`TBD` if variable & needsAmount) & per-person split.
  - Footer: participant avatar stack, action buttons:
    - If paid: `Mark unpaid` (opens `confirmUnpayBill` if `linkedExpense`, else toggles directly).
    - If variable & `needsAmount`: `Enter amount` → variable amount modal.
    - Else: `Mark paid` → `confirmPayBill` modal.
    - Icon buttons: `Payment history` (`History`), `Edit bill` (`Edit3`), `Delete bill` (`Trash2`, only if `canDeleteBill`: Admin, payer, or creator).
- **Empty States:** `Join or create a household first` (no household), `No matching bills`, `No paid bills yet`, `No upcoming bills!` + `Add your first bill`.
- **Modals:**
  1. **`BillModal` (Add / Edit):**
     - Preset category chips (add mode only): `Electricity`, `Wi-Fi / Internet`, `Rent`, `Water`, `Gas / Cylinder`, `Maid / Cook`, `Maintenance`, `Subscriptions / TV`.
     - Fields: `Bill name` (max 80), `Bill Amount Type` (`Fixed amount` | `Variable`), `Amount` (optional if variable), `Due date` (`date`), `Recurrence Cycle` (`One-time`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`), `Bill icon` picker (9 icons), `Responsible payer` chips, `Split between` participant chips + `Select all`/`Deselect all` + live per-person preview.
     - Validations: name required; fixed requires positive amount; dueDate required; ≥1 participant.
  2. **`Mark bill as paid?` Modal:** Optional checkbox `Also split ₹X in shared Expenses` (if not already linked), optional payment note (max 200), `Cancel`, `Confirm paid`.
  3. **`Restore bill to unpaid?` Modal:** Checkbox `Also remove the linked expense from shared Expenses`, `Cancel`, `Mark unpaid`.
  4. **`Enter amount` Modal (Variable bills):** `₹ Amount` input (`step="0.01"`), `Save Amount` → `PATCH /bills/:id/amount`.
  5. **`Payment history` Modal:** Loading, empty, or rows with cycleKey, paidByName, paidAt, note, `Linked to Expenses`, amount, status (`paid` / reverted).
  6. **`ConfirmDialog`:** `Delete bill?`.

### 3.9 `Rent` (`/rent`)
- **Header:** Title `Rent & Deposits`, subtitle `Pro-rated monthly rent & security deposit ledger`, Admin-only `Edit rent` / `Set up rent` button.
- **Summary Banner:** Monthly rent (`Not configured` if unset), due day, payer, split mode; Admin controls: `month` input + `Preview & Generate` button.
- **Members & Stay Dates Card:** Member list with monthly share (`₹/mo`), `In:`/`Out:` dates, `Summary` button (all users → Move-out summary modal), `Dates` button (Admin only → Move dates modal).
- **Rent Cycles Card:** Loading/empty states; each cycle shows month, days, allocated/unallocated, linked indicator, per-member entry rows (days stayed, base + vacant share, total, toggleable `Paid`/`Pending` pill — interactive only for Admin or entry owner).
- **Security Deposits Card:** Admin `Record deposit` button, disclaimer banner (`never affect shared expense balances`), deposit list (member, amount, paidDate, heldBy, notes, status badge `held`/`partially refunded`/`refunded`, deductions list, net refundable & refunded amounts, Admin buttons `+ Deduction` and `Refund status`).
- **Empty State:** No household CTA; no cycles yet; no deposits recorded.
- **Modals:**
  1. **`Monthly Rent Settings` (Admin):** `Monthly Rent (₹)`, `Due Day (1–31)`, `Paid to Landlord by` select, `Share Mode` (`equal` | `custom` with per-member `₹` inputs), `Vacant Days Handling` (`Leave unallocated` | `Split among staying members`).
  2. **`Preview Rent` (Admin):** Toggle vacant days mode (re-calls preview), per-member breakdown table, allocated/vacant/unallocated totals, `alreadyGenerated` warning OR `Confirm & Post <month> Rent`.
  3. **`Stay dates` (Admin):** `Move-in date (optional)`, `Move-out date (optional)`.
  4. **`Move-out Summary`:** Month, pro-rated rent (confirmed/preview), unsettled ledger balance, deposit paid, deposit deductions, final refund.
  5. **`Record Security Deposit` (Admin):** Member select, `Amount (₹)`, `Date paid`, `Held by` (default `Landlord`), `Notes (optional)`.
  6. **`Add Deposit Deduction` (Admin):** Reason (max 200), Amount (₹).
  7. **`Update Refund Status` (Admin):** Status select (`held`, `partially_refunded`, `refunded`), optional refunded amount (₹) when not `held`.

### 3.10 `Meals` (`/meals`)
- **Header:** Title `Meals & Cook`, subtitle `Daily plate headcount, menu & meal splits`, `Split Meal Bill` button.
- **7-Day Date Strip:** `Today`, `Tmrw`, next 5 weekdays with day numbers.
- **Cook Headcount Hero:** Total plates marked IN for selected day + monthly plates count badge.
- **Meal Slots (`Breakfast`, `Lunch`, `Dinner`):**
  - Icon, label, plate count pill, menu text (or hint), cookNote (terracotta if present), `Menu` button.
  - Attendance buttons: `I'm In`, `Skip / Out`, and `Guests` `−`/`+` stepper (0–10, shown when `myStatus === 'in'`).
  - Member breakdown chips: avatar, name/`You`, `+guestCount`, styled by `in` / `out` / unmarked.
- **Empty State:** No household CTA.
- **Modals:**
  1. **`Update <meal> menu`:** `Dish / Menu` (max 160), `Note for Cook / Flatmates` (max 200), checkbox `Notify flatmates about updated menu` (default checked).
  2. **`Split meal cost by plates eaten`:** Period range text, live per-member proportional share preview table (plates, `%`, `₹`), `Expense Title` (default `Monthly Cook & Meal Bill`, max 100), `Total Amount (₹)`, `Paid By` chips, `Create Proportional Expense` button.

### 3.11 `Chores` (`/chores`)
- **Header:** Title `Chores`, subtitle `X of Y done today`, `Add` button.
- **Progress Bar:** Daily completion ratio bar.
- **Fairness Leaderboard Bar** (shown if any member has `count > 0`): Member chips with avatar, name/`You`, completed count.
- **Tabs:** `Today`, `My chores`, `Household`.
- **Chores Card:** Header shows active tab title + `done/total done`; pending listed above completed.
  - Each `ChoreItem`: click row to toggle completion (with spring checkmark animation), label (strikethrough when done), repeat/rotation badge (`Daily`/`Weekly`/`Bi-weekly` + `Rotating`), assignee label (`Unassigned` warning if missing), avatar, `Edit` & `Delete` icon buttons (if `canModifyChore`: Admin, creator, or assignee).
- **Empty States:** No household CTA; `Nothing needs your attention right now.` + `Add a chore`.
- **Modals:**
  1. **`ChoreFormModal` (Add / Edit):** `Task` (max 120, Enter submits), `Assign to` member chips, `Schedule` (`Today` | `Household`), `Due date` (`date`), `Repeat & Auto-Rotation` frequency chips (`One-time`, `Daily`, `Weekly`, `Bi-weekly`), checkbox `Rotate automatically to next flatmate on completion` + `Rotation pool` member toggle chips (min 1).
  2. **`ConfirmDialog`:** `Delete chore?`.

### 3.12 `Shopping` (`/shopping`)
- **Header:** Title `Shopping`, subtitle `X items remaining`, `Add item` button.
- **Collapsible Quick Add Card** (animated): `Item name` input (Enter submits), `Qty` input, `Add` button, `Cancel` (`X`) button, category chips (`Dairy`, `Bakery`, `Cleaning`, `Produce`, `Personal`, `Grains`, `Beverages`, `Other`).
- **Category Filter Chips:** Horizontal scroll (`All` + 8 categories).
- **Frequently Bought Bar** (if `frequentItems.length > 0`): One-tap chips (`+ label (count)`).
- **Pending Items Grouped by Category:** Colored dot header; item rows with check circle (`toggle`), label, claim status (`You're buying` / `<name> is buying`), quantity, claim pill (`I'm buying` / `Release` / `Claimed`), `addedBy` avatar, `Edit` button, `Remove` (`X`) button (hover-reveal on desktop, 60% opacity on mobile).
- **In Cart Section** (if `done.length > 0`): Header with `Split as Expense` button; done rows with check circle, strikethrough label, quantity, `Undo` button.
- **Empty States:** No household CTA; `Your shopping list is empty.` + `Add item`.
- **Modals:**
  1. **`Checkout cart to Expenses`:** `Expense Title` (pre-filled with first 4 items), `Total Receipt Amount (₹)`, `Category` select (expense categories), `Paid By` chips, `Split Between` chips (live per-person preview), checkbox `Remove N purchased item(s) from In cart after logging`, `Log Expense & Split`.
  2. **`Edit shopping item`:** `Item name` (max 100), `Quantity` (max 40), `Category` select, `Save Changes`.

### 3.13 `Calendar` (`/calendar`)
- **Header:** Title `House Calendar`, subtitle `Bills, chores, recurring expenses & meals`, `Today` button.
- **Month Grid Card:** Prev/Next month chevrons, month/year label, `Sun–Sat` header, day cells showing colored indicator dots for up to 4 event types (`bill` terracotta, `chore` success, `recurring` forest, `meal` warning); highlights selected & today.
- **Agenda Card:** `Agenda for Today` / selected ISO date, item count, clickable rows (navigates to `/bills`, `/chores`, `/expenses`, `/meals`) with icon badge, title (strikethrough if done), subtitle, type pill.
- **Empty States:** No household CTA; `No bills, chores, or meals scheduled for this day.`

### 3.14 `People` (`/people`)
- **No Household View:** Empty illustration, `Create Flat` + `Join with Code` buttons + respective modals (`Create a New Flat`, `Join Existing Flat`).
- **Header (with household):** Title `People`, subtitle `<household.name>`, `Post` button.
- **Household Summary Card:** Short code badge, name, location & est. year, avatar stack, Admin-only `Edit` button.
- **Members Card:** Count, `Invite Flatmate` link, member rows (avatar, name + `(you)`, joined date, `Admin`/`Member` pill, Admin-only promote/demote `ShieldCheck` button & remove `UserMinus` button).
- **Embedded `AwayModePanel`** (`app/src/components/ui/AwayModePanel.jsx`):
  - Header: `Away Mode`, Admin-only `Rules` toggle, `Set away` button.
  - Admin rules panel: toggle skip/include per expense category (8 categories).
  - Active away rows: avatar, name/`You`, `Away now` badge if overlapping today, date range + note, owner/Admin `Edit` & `Cancel` buttons.
  - Empty: `Everyone is home...`
  - Modal (`Set Away Mode` / `Edit Away Dates`): `Start date`, `End date`, `Optional note` (max 200), validation (`endDate >= startDate`).
- **Embedded `PollsPanel`** (`app/src/components/ui/PollsPanel.jsx`):
  - Header: `Polls (N)`, `New poll` button.
  - Loading/empty states: `Loading polls...`, `No active polls yet...`.
  - Poll cards: title, author, badges (`Anonymous`, `Multi-select`, `Closed`, `Ends <date>`, `Tie`), creator/Admin `Close` (`Lock`) & `Delete` (`Trash2`) buttons, interactive option vote bars (percentage fill, check if voted, `Winner`/`Tied` badge when closed, voter names unless anonymous), total votes & voters footer.
  - Modal (`Create Poll`): `Question / Title` (max 160), 2–6 option inputs (`+ Add option` / remove `X`, max 120 each), `Allow multiple choices` checkbox, `Anonymous (hide voter names)` checkbox, `Optional deadline` (`datetime-local`).
- **Announcements & Polls Card** (legacy announcement feed with optional embedded poll):
  - Empty: `No announcements yet...`.
  - Notice rows: author avatar/name, `Pinned` badge, relative time, author/Admin `Pin`/`Unpin` & `Delete` buttons, body text, optional single-choice poll option bars with vote counts & `%`.
- **Household Info Card:** `Address`, `Wi-Fi` (name & password), `Security` (gate code & note), Admin-only `Edit` link.
- **House Rules Card** (if `houseRules.length > 0`): Numbered rules list.
- **Footer Button:** `Leave Household` (danger styled) → `ConfirmDialog`.
- **Modals on `People`:**
  1. **`Post announcement`:** `textarea` (max 500 backend), `Pin to top` checkbox, `Add Poll`/`Remove Poll` toggle (2–5 inline poll options), `Post to household` / `Post poll to household`.
  2. **`Edit household details` (Admin):** `Flat Name` (max 80), `Short Code` (max 5, uppercased), `Location` (max 120), `Full Address` (max 250), `Wi-Fi Name`, `Wi-Fi Password`, `Gate Code`, `Security Note`, `House Rules (one per line)`.
  3. **`Invite a Flatmate`:** Short invite code box + `Copy` button, QR code (`170px` for `/join?code=<code>`), `Share Invite` (Web Share API with clipboard fallback), `Copy Link`, `WhatsApp` external link (`https://wa.me/?text=...`), Admin-only `Generate New 24-Hour Code` button.
  4. **`ConfirmDialog` — Remove member:** Disabled with warning message if member has non-zero net balance!
  5. **`ConfirmDialog` — Leave household:** Disabled with warning message if current user has non-zero net balance!

### 3.15 `Profile` (`/profile`)
- **Header:** Title `Profile`, profile summary (XL Avatar, name, email, household + role).
- **Sections & Controls:**
  - **Account:** `Personal info & UPI` → Edit modal; `Change password` → Change password modal.
  - **Household:** `<household.name>` (→ `/people` or `/`); `Invite a flatmate` (shows code → `/people`).
  - **Finances & Debts:** `Smart Settlement` toggle switch (calls `toggleSmartSettlement`).
  - **Notifications:**
    - `Notification Center` (opens drawer, shows unread count)
    - `Background Web Push` toggle (if `pushSupported`)
    - `🧪 Test Notifications (Dev)` (only `import.meta.env.DEV` → `TestNotificationModal`)
    - Preference toggles (`role="switch"`): `Expense alerts`, `Bill reminders`, `Chore reminders`, `Shopping list alerts`, `Meals & cook updates`, `Announcements & Polls`.
  - **Appearance:** `Theme` segmented chips (`Light` / `Dark`, persists locally & via API); `Currency` (`Indian Rupee (₹)`, static).
  - **Privacy:** `Data & privacy` → Privacy modal; `Delete account` (danger) → Delete account modal.
  - **About Dwellio:** `Application Mode` (`Installed PWA (Standalone App)` / `Web Browser`), `Version` (`1.1.0`), `Install App` (only when `!isStandalone && isInstallable`), `Send feedback` → Feedback modal.
- **Footer:** `Sign out` button → `ConfirmDialog`, footer text `dwellio · made with care`.
- **Modals:**
  1. **`Edit personal info`:** `Display Name` (2–50), `UPI ID (optional)`, `Email` (disabled).
  2. **`Change password`:** `Current Password`, `New Password` (≥8), `Confirm New Password` (must match).
  3. **`Data & Privacy`:** `Export Expenses CSV Statement` (`exportRowsToCsv`), `Export Full Household JSON`.
  4. **`Delete account`:** Danger warning, password confirmation input, `Permanently delete account`.
  5. **`Send feedback`:** `textarea`, `Copy Feedback Summary` (copies version, mode & feedback to clipboard).
  6. **`ConfirmDialog`:** `Sign out?`.
  7. **`TestNotificationModal`** (`DEV` only).

---

## 4. Shared UI Components & Overlays

| Component | Path | Purpose / States |
|---|---|---|
| `AppShell` | `components/layout/AppShell.jsx` | Desktop sidebar, mobile bottom nav, mobile More drawer sheet |
| `Avatar` | `components/ui/Avatar.jsx` | Deterministic-color initials circle (`xs`, `sm`, `md`, `lg`, `xl`) |
| `Modal` | `components/ui/Modal.jsx` | Responsive dialog (bottom sheet mobile, centered modal desktop), Escape key, body scroll lock, sizes `sm`/`md`/`lg` |
| `ConfirmDialog` | `components/ui/ConfirmDialog.jsx` | `alertdialog` with `Cancel` + `Confirm`, variants `danger`/`primary`, supports `confirmDisabled` |
| `EmptyState` | `components/ui/EmptyState.jsx` | Icon, title, description, optional CTA button + children |
| `Skeleton` | `components/ui/Skeleton.jsx` | `SkeletonLine`, `SkeletonCircle`, `SkeletonCard` shimmer placeholders |
| `OfflineBanner` | `components/ui/OfflineBanner.jsx` | Top status bar: offline/cached, offline + queued count, syncing queued count |
| `InstallPrompt` | `components/ui/InstallPrompt.jsx` | Floating install banner (1.2s delay when not standalone), iOS Safari & Android Chrome step-by-step guide modal |
| `NotificationCenter` | `components/ui/NotificationCenter.jsx` | Slide-over drawer (filter tabs: `All`, `Unread`, `Expenses`, `Bills`, `Meals`, `Chores`, `Market`; date groups: `Today`, `Yesterday`, `Earlier`; `Read all`, per-item mark read & delete, `Clear notification history`, native push prompt banner, `DEV` simulator) + floating top activity toast |
| `TestNotificationModal` | `components/ui/TestNotificationModal.jsx` | `DEV`-only modal: OS permission status banner (`granted`/`denied`/`default` + Chrome unblock guide), 6 quick presets, custom alert composer (actor chips, category chips, title, message) |
| `AwayModePanel` | `components/ui/AwayModePanel.jsx` | Away dates manager + Admin category skip-away rules |
| `PollsPanel` | `components/ui/PollsPanel.jsx` | Real-time polls with multi-choice, anonymous, deadlines, tie/winner states |
| `CategoryMeta` / `categoryUtils` | `components/expenses/` | Expense category icon & color badges |
| `ExpenseCommentsSection` | `components/expenses/ExpenseCommentsSection.jsx` | Expense dispute flag/resolve + real-time comment CRUD |
| `BalanceExplainModal` | `components/expenses/BalanceExplainModal.jsx` | Paisa-exact direct & smart-netted balance explanation timeline |

---

## 5. Role & Permission Matrix

| Capability | Admin | Member | Special Ownership Rule |
|---|---|---|---|
| Edit household details, Wi-Fi, gate code, house rules | ✅ | ❌ | — |
| Generate new 24h invite code | ✅ | ❌ | — |
| Promote / demote member role | ✅ | ❌ | Cannot remove self via Admin button |
| Remove member | ✅ | ❌ | Blocked if target has non-zero net balance |
| Leave household | ✅ | ✅ | Blocked if self has non-zero net balance |
| Configure rent, preview/generate cycle, manage deposits/deductions/refunds, edit stay dates | ✅ | ❌ | — |
| Toggle rent cycle entry Paid/Pending | ✅ | Own entry only | — |
| Configure category skip-away rules | ✅ | ❌ | — |
| Edit / cancel away period | ✅ | Own only | — |
| Edit / delete expense | ✅ | ❌ | Unless creator or payer |
| Flag expense as disputed | ✅ | ❌ | Unless creator, payer, or participant |
| Resolve expense dispute | ✅ | ❌ | Unless creator or payer |
| Edit / delete expense comment | ❌ (author only in UI) | Author only | UI checks `c.authorId === currentUserId` |
| Execute Smart Settlement Plan | All txs | Only txs involving self | — |
| Delete settlement | ✅ | ❌ | Unless creator, `from`, or `to` |
| Delete bill | ✅ | ❌ | Unless payer or creator |
| Edit / delete chore | ✅ | ❌ | Unless creator or assignee |
| Pin / delete announcement | ✅ | ❌ | Unless author |
| Close / delete poll | ✅ | ❌ | Unless creator |

---

## 6. API Endpoints & Real-Time Events

### 6.1 REST API Calls (`app/src/utils/api.js` base: `VITE_API_URL` or `<proto>://<host>:5000/api` / `http://127.0.0.1:5000/api`)
- **Auth (`/api/auth`):** `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PUT /profile`, `PUT /password`, `DELETE /account`
- **Households (`/api/households`):** `GET /invite-preview?code=` (public, rate-limited), `POST /`, `GET /current`, `PUT /:id`, `POST /:id/invite`, `POST /join`, `DELETE /:id/members/:userId`, `PATCH /:id/members/:userId/role`, `PATCH /:id/members/:userId/move-dates`, `GET /:id/balances`, `GET /:id/balances/explain?counterpartyId=`, `GET /:id/settlement-plan`, `POST /:id/smart-settle`, `PATCH /:id/smart-settlement-toggle`, `PATCH /:id/away-settings`
- **Expenses (`/api/expenses`):** `GET /` (supports `paginated=1`, `from`, `to`, `category`, `payerId`, `participantId`, `q`, `page`, `limit`), `POST /`, `PUT /:id`, `DELETE /:id`, `PATCH /:id/dispute`, `GET /:id/comments`, `POST /:id/comments`, `PUT /:id/comments/:commentId`, `DELETE /:id/comments/:commentId`
- **Recurring Expenses (`/api/recurring-expenses`):** `GET /`, `POST /`, `PATCH /:id/toggle`, `POST /:id/trigger`, `DELETE /:id`
- **Settlements (`/api/settlements`):** `GET /`, `POST /`, `DELETE /:id`
- **Bills (`/api/bills`):** `GET /`, `GET /trends`, `POST /`, `PUT /:id`, `PATCH /:id/amount`, `GET /:id/history`, `PATCH /:id/toggle-paid`, `DELETE /:id`
- **Rent (`/api/rent`):** `GET /config`, `PUT /config`, `GET /cycles`, `POST /cycles/preview`, `POST /cycles/confirm`, `PATCH /cycles/:id/entries/:userId/pay`, `GET /move-out-summary/:userId`, `GET /deposits`, `POST /deposits`, `POST /deposits/:id/deductions`, `PATCH /:id/refund`
- **Meals (`/api/meals`):** `GET /?from=&to=`, `GET /summary`, `PUT /slot`, `PATCH /menu`, `POST /split-expense`
- **Chores (`/api/chores`):** `GET /`, `POST /`, `PUT /:id`, `PATCH /:id/toggle`, `DELETE /:id`
- **Shopping (`/api/shopping`):** `GET /`, `GET /frequent?limit=8`, `POST /`, `PUT /:id`, `PATCH /:id/claim`, `PATCH /:id/release`, `PATCH /:id/toggle`, `DELETE /:id`
- **Away (`/api/away`):** `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`
- **Polls (`/api/polls`):** `GET /`, `POST /`, `POST /:id/vote`, `PATCH /:id/close`, `DELETE /:id`
- **Announcements (`/api/announcements`):** `GET /`, `POST /`, `PATCH /:id/pin`, `POST /:id/vote`, `DELETE /:id`
- **Activity (`/api/activity`):** `GET /` (also `?limit=20`)
- **Notifications (`/api/notifications`):** `GET /`, `GET /vapid-public-key`, `POST /subscribe`, `DELETE /subscribe`, `PATCH /read-all`, `DELETE /clear-all`, `PATCH /:id/read`, `DELETE /:id`

*Idempotency keys sent by client:* `clientRequestId` on `POST /expenses`, `POST /settlements`, `POST /households/current/smart-settle`.  
*Rate limiters (backend):* `authLimiter` (30 / 15m), `inviteLimiter` (25 / 15m).

### 6.2 Socket.IO Events
- **Client → Server:** `household:sync`
- **Server → Client:**
  - Notifications: `notification:new`
  - Expenses: `expense:created`, `expense:updated`, `expense:deleted`, `expense:settled`, `expense:disputed`, `expense:comment_created`, `expense:comment_updated`, `expense:comment_deleted`
  - Settlements & Balances: `settlement:created`, `settlement:deleted`, `balance:updated`
  - Recurring: `recurring:created`, `recurring:updated`, `recurring:deleted`
  - Chores: `chore:created`, `chore:updated`, `chore:toggled`, `chore:deleted`
  - Bills: `bill:created`, `bill:updated`, `bill:toggled`, `bill:deleted`
  - Shopping: `shopping:added`, `shopping:updated`, `shopping:toggled`, `shopping:removed`
  - Announcements: `announcement:posted`, `announcement:updated`, `announcement:deleted`
  - Away: `away:created`, `away:updated`, `away:cancelled`
  - Meals: `meal:updated`
  - Polls: `poll:created`, `poll:updated`, `poll:closed`, `poll:deleted`
  - Rent & Deposits: `rent:config_updated`, `rent:cycle_created`, `rent:cycle_updated`, `deposit:updated`
  - Household: `household:updated`, `household:member_joined`, `household:member_removed`, `household:member_updated`

---

## 7. Notifications & Alerts Inventory
- **In-app Toast (`ToastContext`):** Top-right stack (`success`, `error`, `info`, `warning`).
- **Real-time Activity Toast (`NotificationCenter`):** Top floating banner (4.5s auto-dismiss, click navigates to `actionUrl`, `X` dismisses).
- **Notification Center Drawer:** Badge count on sidebar, mobile More button, Home bell; filter tabs; date grouping; mark read / read all / delete / clear all; Web Push opt-in banner.
- **Native OS Notifications & Web Push:** Service Worker `push` + `notificationclick` focus/navigate, VAPID subscribe/unsubscribe, permission sync on window focus.
- **Per-Category Notification Preferences (`Profile`):** `expense`, `bill`, `chore`, `shopping`, `meal`, `announcement`.
- **Dev Simulation:** `TestNotificationModal` + simulator panel inside `NotificationCenter` (`import.meta.env.DEV` only).

---

## 8. PWA Features Inventory
- **Manifest (`app/public/manifest.json`):** `name`/`short_name`: `Dwellio`, `display`: `standalone`, `display_override`: `["standalone", "window-controls-overlay"]`, `background_color`: `#F7F4EE`, `theme_color`: `#243B36`, `orientation`: `portrait-primary`, icons (`192`, `512`, `maskable-512`), `categories`: `["lifestyle", "productivity"]`.
- **HTML Meta Tags (`app/index.html`):** `viewport-fit=cover`, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style="black-translucent"`, `theme-color`, favicons (`16`, `32`, `.ico`), `apple-touch-icon` (`180x180`).
- **Service Worker (`app/public/sw.js`, `CACHE_NAME = 'dwellio-v10'`):**
  - Pre-caches app shell & icons on `install`, calls `skipWaiting()`.
  - Cleans old caches & calls `clients.claim()` on `activate`.
  - Bypasses Vite dev/HMR, `/src/`, `node_modules`, `/api`, non-GET, cross-origin, `?v=`, `?token=`.
  - Navigation requests: network-first with cached `/index.html` fallback (503 offline fallback).
  - Static assets: stale-while-revalidate.
  - Handles `push` and `notificationclick` events.
- **Registration (`app/src/main.jsx`):** Registers `/sw.js` with scope `/` on load/ready.
- **Install Experience:** `PWAContext` + `InstallPrompt` banner + iOS Safari / Android Chrome instructions modal + Profile `Install App` row.
- **Standalone Styling (`app/src/index.css`):** `.pb-safe`, `.pt-safe`, `html.is-standalone` (`-webkit-touch-callout: none`, `overscroll-behavior-y: none`, `user-select: none` except inputs/textarea/contenteditable), `min-h-dvh`.
- **Offline Resilience:** `OfflineBanner`, full `localStorage` snapshot cache per user, queued offline actions (`shopping_add`, `shopping_toggle`, `chore_toggle`) replayed on reconnect.
