# Dwellio — Design System (Phase 2)

> **Direction:** *Architectural Ledger* — a sunlit modern apartment floorplan meets a crisp Swiss household account book. Calm, structured, legible, and built for daily roommate life on mobile first.

---

## 1. Design Concept & Critique

### Subject Matter
Dwellio is a shared-living expense, bill, rent, chore, meal, and grocery PWA. Every screen answers one practical question: *who owes what, what is due next, and who is taking care of what at home?*

### What Changed From the Previous UI (and Why)
- **Shifted off the cliché warm-cream (`#F7F4EE`) + soft terracotta (`#D97757`) palette** onto a crisp **Sunlit Limestone (`#F2F5F4`) + Deep Architectural Pine-Teal (`#0F4C45`) + Kiln Copper (`#B84E21`)** palette with stronger contrast ratios.
- **Introduced a purposeful two-typeface system:** `Bricolage Grotesque` (geometric-humanist display face with domestic warmth) for headings, wordmark, and hero currency figures, paired with `Plus Jakarta Sans` for sharp UI labels, controls, and `tabular-nums` ledgers.
- **Replaced identical 14px rounded cards everywhere** with an intentional radius hierarchy (`24px` hero ledger → `18px` section panels → `12px` interactive rows/inputs → `full` pills/avatars) and hairline borders instead of fuzzy shadows.
- **Fixed desktop wasted space:** evolved from a narrow `640px` phone strip into a fluid mobile-first layout expanding to a calm asymmetric **bento dashboard (`max-w-[1160px]`)** beside a persistent `252px` sidebar.
- **Enforced typographic restraint:** sentence-case section labels (no tracked-out ALL-CAPS eyebrows everywhere), no single-word colored headline gimmicks, minimized middle-dot (`·`) strings, and crisp `tabular-nums` on every financial figure.
- **Accessibility floor:** every interactive control has `>= 44px` touch target height on mobile, crisp `:focus-visible` ring, WCAG AA (`>= 4.5:1`) text contrast in both light and dark themes, and zero horizontal overflow down to `360px`.

---

## 2. Color Tokens

### Light Theme (`:root`) — *Sunlit Limestone & Pine Ink*
| Role | Token | Hex | Contrast Notes |
|---|---|---|---|
| Canvas background | `--background` | `#F2F5F4` | Base drafting paper surface |
| Card / Sheet | `--card` | `#FFFFFF` | Crisp flat sheet over canvas |
| Subtle / Inset | `--secondary` / `--muted` | `#E6ECE9` | Chips, hover states, input fills |
| Primary Brand | `--primary` | `#0F4C45` | Deep pine-teal (`#FFFFFF` text = **9.8:1**) |
| Primary Soft Wash | `--brand-soft` | `#E3F0ED` | Soft teal tint for active pills/icons |
| Accent / Action | `--accent` | `#B84E21` | Kiln copper (`#FFFFFF` text = **4.9:1**, on `#FFFFFF` text = **4.9:1**) |
| Accent Soft Wash | `--accent-soft` | `#FBECE5` | Soft copper wash for due-soon bills & alerts |
| Primary Ink | `--foreground` | `#12201D` | **16.2:1** on `#FFFFFF`, **14.8:1** on `#F2F5F4` |
| Muted Ink | `--muted-foreground` | `#4E605B` | **6.5:1** on `#FFFFFF`, **5.9:1** on `#F2F5F4` |
| Hairline Border | `--border` | `#D4DDD9` | Crisp architectural divider |
| Success | `--success` | `#15734E` | **5.7:1** on `#FFFFFF` (soft `#E4F4ED`) |
| Warning | `--warning` | `#8F5B00` | **5.4:1** on `#FFFFFF` (soft `#FDF3DA`) |
| Danger | `--danger` | `#B42318` | **6.5:1** on `#FFFFFF` (soft `#FDECEB`) |

### Dark Theme (`.dark`) — *Evening Slate & Warm Copper*
| Role | Token | Hex | Contrast Notes |
|---|---|---|---|
| Canvas background | `--background` | `#0D1413` | Deep night architectural slate |
| Card / Sheet | `--card` | `#141F1D` | Elevated flat slate sheet |
| Subtle / Inset | `--secondary` / `--muted` | `#1C2926` | Chips, hovers, inset controls |
| Primary Brand | `--primary` | `#2FA393` | Bright pine-mint (`#071412` text = **6.8:1**) |
| Primary Soft Wash | `--brand-soft` | `#17322E` | Active tints |
| Accent / Action | `--accent` | `#EB8658` | Warm copper glow (`#141F1D` text = **6.4:1**) |
| Accent Soft Wash | `--accent-soft` | `#352019` | Copper wash |
| Primary Ink | `--foreground` | `#EDF2F0` | **14.8:1** on `#141F1D` |
| Muted Ink | `--muted-foreground` | `#9BB0AA` | **7.4:1** on `#141F1D` |
| Hairline Border | `--border` | `#253431` | Subtle slate rule |
| Success | `--success` | `#52C799` | Soft `#143026` |
| Warning | `--warning` | `#F0B44A` | Soft `#312611` |
| Danger | `--danger` | `#F27469` | Soft `#361918` |

---

## 3. Typography

- **Display Font (`--font-display`):** `Bricolage Grotesque` (600, 700, 800) — brand wordmark, page titles, hero balance amounts, modal titles.
- **Body / UI Font (`--font-sans`):** `Plus Jakarta Sans` (400, 500, 600, 700) — navigation, controls, forms, lists, descriptions.
- **Numerals:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) on all `₹` amounts, percentages, counts, dates, and calendars.

### Type Scale
| Token / Role | Size / Line-Height | Weight | Tracking |
|---|---|---|---|
| Hero Balance | `clamp(2rem, 5vw, 2.75rem)` / `1.05` | 800 | `-0.04em` |
| Page Title (`h1`) | `clamp(1.5rem, 3vw, 1.875rem)` / `1.15` | 800 | `-0.03em` |
| Section Heading (`h2`) | `1rem` (`16px`) / `1.3` | 700 | `-0.015em` |
| Card Row Title | `0.875rem` (`14px`) / `1.35` | 600 | `-0.005em` |
| Body / Control | `0.875rem` (`14px`) / `1.5` | 500 | `0` |
| Secondary Meta | `0.75rem`–`0.8125rem` (`12–13px`) / `1.4` | 500 | `0` |
| Micro Badge / Nav | `0.6875rem`–`0.75rem` (`11–12px`) / `1.2` | 600 | `0` |

---

## 4. Layout, Spacing & Breakpoints

- **Mobile-first base (`360px` – `767px`):**
  - `16px` horizontal padding (`px-4`), `min-h-[44px]` touch targets on all controls.
  - Sticky compact mobile top bar (`brand`, quick theme toggle, notifications, profile avatar).
  - Fixed bottom navigation bar (`Home`, `Expenses`, `Bills`, `Chores`, `More`) with `env(safe-area-inset-bottom)`.
  - Zero horizontal scroll guaranteed (`overflow-x-clip` on shell, `min-w-0` on flex/grid children).
- **Tablet (`768px` – `1023px`):**
  - Persistent sidebar (`228px`) + fluid workspace (`px-6 py-7`).
- **Desktop (`1024px` – `1440px+`):**
  - Persistent sidebar (`248px`) + centered max-width workspace (`max-w-[1160px] px-8 py-8`).
  - Asymmetric 2-column grid (`minmax(0, 1.45fr) minmax(300px, 1fr)`) on dashboard and rich views.

### Radius & Elevation Hierarchy
- Hero ledger card: `rounded-[24px]` (primary deep pine surface with subtle architectural grid + lazy Three.js isometric house accent).
- Section panel: `rounded-[18px]` (`1px solid var(--border)` flat sheet).
- Interactive row / input / button: `rounded-[12px]`.
- Status pill / chip / avatar: `rounded-full`.
- Shadows reserved solely for floating overlays (modals, drawers, toasts, install prompt).

### Home Screen Wireframe
```text
MOBILE (360–390px)                DESKTOP (1024–1440px)
+---------------------------+     +---------+------------------------------------------+
| [D] dwellio    [☀][🔔][A] |     | [D]     | Good evening, Aarav             [🔔] [A] |
+---------------------------+     | dwellio | Your shared home at a glance             |
| Good evening, Aarav       |     |         +----------------------------+-------------+
| Your shared home          |     | Home    |  [Hero Ledger Card + 3D]   | Quick       |
+---------------------------+     | Expense |  You owe ₹1,420            | actions     |
| [Hero Ledger Card + 3D]   |     | Bills   |  Owed to you ₹650  [View]  | 2x2 grid    |
| You owe ₹1,420   [Settle] |     | Rent    +----------------------------+-------------+
+---------------------------+     | Meals   |  Today's chores            | Next bill   |
| [Quick Actions 2x2]       |     | Chores  |  [ ] Clean kitchen   You   | Electricity |
+---------------------------+     | Shop    |  [x] Take out trash  Riya  | ₹1,840 3d   |
| [Next Bill] [Today Meals] |     | Cal     +----------------------------+-------------+
+---------------------------+     | People  |  Shopping list (chips)     | Today meals |
| [Today's Chores]          |     | ------- |  Milk · Bread · +Add       | 6 plates IN |
+---------------------------+     | Alerts  +----------------------------+-------------+
| [Shopping List]           |     | Theme   |  Recent activity                         |
+---------------------------+     | Profile |  Riya logged WiFi ₹999                   |
| [Recent Activity]         |     +---------+------------------------------------------+
+---------------------------+
| Home Exp Bills Chore More |
+---------------------------+
```

---

## 5. Motion & 3D Rules

- **Library Separation:**
  - `framer-motion` (wrapped in `<MotionConfig reducedMotion="user">`): route transitions, modals, bottom sheets, toasts, `layout` list reordering.
  - `gsap`: one-shot orchestrated page hero entrance, smooth balance counter tween (`tabular-nums` snap), subtle chore-completion checkmark burst. Never animate the same DOM element with both libraries.
  - Always guard GSAP with `gsap.matchMedia()` checking `(prefers-reduced-motion: reduce)` and clean up via `ctx.revert()` on unmount.
- **Three.js (`AmbientHouseScene`):**
  - Strictly lazy-loaded via `React.lazy()` + `Suspense` so it never blocks initial TTI or daily expense entry.
  - Only mounted on calm focal surfaces: `Home` hero corner / no-household welcome state, and later `Onboarding` / auth showcase.
  - Minimal geometric isometric apartment block (3 translucent architectural volumes + crisp wireframe edges) matching current light/dark tokens.
  - Caps pixel ratio at `1.5`, pauses on `visibilitychange` (`document.hidden`), cleanly disposes geometries/materials/renderer on unmount.
  - Automatic static SVG blueprint fallback (`AmbientHouseFallback`) when `prefers-reduced-motion: reduce`, WebGL unavailable, or while loading.

---

## 6. Shared Components (`app/src/components/ds/`)
- `LogoMark`: Custom SVG architectural emblem + wordmark.
- `Button`: Accessible primitive (`primary`, `secondary`, `accent`, `ghost`, `danger`, `soft`), `sm`/`md`/`lg`, `>= 44px` mobile hit area, focus-visible ring.
- `Surface`: Tonal container (`hero`, `panel`, `inset`, `interactive`).
- `Badge`: Sentence-case tinted status pill (`neutral`, `brand`, `accent`, `success`, `warning`, `danger`).
- `ThemeToggle`: Light/Dark switcher synced with `localStorage` and `AuthContext`.
- `AmbientHouseScene` & `AmbientHouseFallback`: Lazy Three.js accent + static SVG fallback.
