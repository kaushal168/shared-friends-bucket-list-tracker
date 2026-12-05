# Orbit: Shared Friends & Couples Bucket List Tracker

A lively, privacy-first shared space built for **all duos: best friends, platonic soulmates, and couples** who want to track **life bucket-list adventures** and **timeboxed goals** together.

To everyone else, it looks like a calm, minimalist ambient page (`Orbit Journal`). Press **`Alt + V`** on desktop (or hold the corner emblem for **`1.5s`** on mobile), enter your personal passcode, and the magic happens: your shared, colorful workspace opens up.

---

## See the Magic (`Alt + V` Reveal)

| 1. Unassuming Cover Screen | 2. Press `Alt + V` (or `1.5s` mobile hold) |
| :---: | :---: |
| ![Cover Screen](docs/screenshots/cover.png) | ![Secret Passcode Modal](docs/screenshots/unlock-modal.png) |

| 3. Timeline Goals & Horizon Momentum | 4. Life Bucket List & Adventure Spinner |
| :---: | :---: |
| ![Timeline Goals](docs/screenshots/timeline.png) | ![Life Bucket List Dark Mode](docs/screenshots/bucket-list.png) |

*(Demo screenshots shown with sample duo **Harry & Sally**; your real names and passcodes live strictly in `.env` / Vercel Environment Variables.)*

---

## Features Built for Two

- **Stealth Zero-Leak Gate**:
  - Unauthenticated requests only render the Cover Screen with zero goals, names, or secrets in HTML or client JS bundles.
  - Desktop trigger: `Alt + V` (plus `Ctrl/Cmd + Shift + V` fallback).
  - Mobile trigger: `1.5s` stealth long-press on the bottom-right corner star (with iOS Safari callout suppression).
  - Instant **Lock** button clears the `HttpOnly` session cookie immediately.
- **Real Server-Side Security**:
  - Salted `crypto.scrypt` verification on Node.js runtime (`timingSafeEqual`).
  - Persistent rate limiting stored in Turso (`auth_attempts`) using HMAC-SHA256 hashed IPs.
  - Display names (`USER1_NAME`, `USER2_NAME`) are loaded on the server only after unlocking.
- **Smart Timeline Goals**:
  - Custom DatePicker with quick presets (`+2W`, `+1M`, `+3M`, `+6M`, `+1Y`) and calendar popover.
  - Horizons (`This Month`, `3-Month Sprint`, `6-Month Horizon`, `Longer Horizon 6M+`) calculate automatically from target dates.
  - Inline add, toggle, and edit milestone checklists with optimistic UI updates.
  - **Recurring Goals (`+X months`)**: Auto-schedules the next cycle when marked done, with a one-click **Stop repeating** pill.
  - **"Each of Us" Solo-Split Mode**: Shared goals done individually log your win to **Wins & Memories** and automatically pass the remaining goal to the other person.
- **Life Bucket List & Wins Wall**:
  - Color-coded categories, owner & sort filters, **Spin Next Adventure** randomizer, confetti celebrations, and **Memory Stamp** notes.
- **Lively Visual Polish**:
  - Auto-seasonal canvas particles (Snow, Petals, Fireflies, Rain, Leaves, or Off).
  - Custom colored desktop pointer (`user1` vs `user2` gradients) with header toggle.
  - 3 palette presets (**Warm Sunset**, **Midnight Orbit**, **Matcha Cream**) in both Light and Dark mode, plus mobile PWA support.

---

## Tech Stack

- **Framework**: Next.js (App Router, TypeScript)
- **Styling & Motion**: Tailwind CSS v4, Framer Motion, Lucide Icons, `canvas-confetti`
- **Database & ORM**: Turso (`@libsql/client`) + Drizzle ORM
- **Auth**: Node `crypto.scrypt` + `jose` (`HttpOnly` JWT session cookie)

---

## Local Setup

1. Clone and install dependencies:
   ```bash
   npm install
   ```
2. Generate salted passcode hashes and a `SESSION_SECRET`:
   ```bash
   npm run hash-passcode
   ```
3. Copy `.env.example` to `.env.local` and fill in your values:
   - `USER1_NAME` and `USER2_NAME` (your display names)
   - `USER1_PASSCODE_HASH`, `USER2_PASSCODE_HASH`, and `SESSION_SECRET`
   *(Leave `TURSO_DATABASE_URL` blank locally to use `file:./local.db`.)*
4. Push the Drizzle schema:
   ```bash
   npm run db:push
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and press `Alt + V` (or long-press the bottom-right corner star on mobile). Starter goals auto-seed once on first unlock via `app_meta`.

---

## Free Deployment (Turso + Vercel)

This repo supports two deployment modes from the exact same codebase using `APP_MODE`:

- **Private 2-Person Mode (`APP_MODE="single"`, default)**: Your personal stealth journal. Passcodes, names, and your database stay private.
- **Public Multi-Duo Mode (`APP_MODE="multi"`)**: Hosts isolated private rooms for any duo (`roomCode` + two personal passcodes + one-time Recovery Key + Room Settings & JSON export).

### Deployment A: Your Private Orbit (`APP_MODE="single"`)

1. Create a free database on [Turso](https://turso.tech/) (standard `libSQL` engine) and grab `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Push the schema to Turso once from your terminal (with your Turso vars in `.env.local` or exported in your shell):
   ```bash
   npm run db:push
   ```
3. Import this repository on [Vercel](https://vercel.com/) (Hobby free tier) and customize your project name for your private URL.
4. Add these **Environment Variables** in Vercel Project Settings:
   - `APP_MODE="single"` (or omit; `"single"` is default)
   - `USER1_NAME`
   - `USER2_NAME`
   - `USER1_PASSCODE_HASH`
   - `USER2_PASSCODE_HASH`
   - `SESSION_SECRET`
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
5. Deploy! On your phone, open the URL in Safari or Chrome and use **Add to Home Screen** for a native PWA feel.

### Deployment B: Public Multi-Duo Site (`APP_MODE="multi"`)

1. Create a **second, separate Turso database** (so public rooms are completely isolated from your private data) and run `npm run db:push` against it.
2. Create a second Vercel project pointing to this same GitHub repo.
3. Add only these 4 **Environment Variables** in Vercel Project Settings:
   - `APP_MODE="multi"`
   - `SESSION_SECRET` (generate a separate random 64-char hex secret)
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
4. Deploy! Visitors can create a room with custom names/passcodes, save their one-time recovery key, invite their partner via `/?room=<roomCode>`, export room backups as JSON, or delete their room.
