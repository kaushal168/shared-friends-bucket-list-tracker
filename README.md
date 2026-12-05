# Orbit — Two Friend's Private Tracker

A colorful, mobile-friendly shared tracker for **timeline goals (1–6+ months)** and **life bucket-list adventures**, hidden behind `Alt+V` (desktop) and a stealth `1.5s` corner long-press (mobile).

## Security Design
- **Zero Secrets in Source Code**: Personal passcodes are never stored in code or client JS. Only salted `scrypt` hashes live in `.env.local` / Vercel Environment Variables.
- **Zero-Leak Public Cover**: Unauthenticated visitors on `/` only receive the minimal Cover Screen; `src/app/page.tsx` checks the `HttpOnly` signed JWT session cookie on the server before querying or rendering any data.
- **Persistent Serverless Rate Limiting**: Failed unlock attempts are tracked by HMAC-hashed IP inside Turso (`auth_attempts`), surviving Vercel cold starts and concurrent invocations.
- **One-Time Starter Seed**: Starter goals seed once via `app_meta.seeded = "true"` and will not resurrect if you delete them.

## Local Setup

1. Generate your salted passcode hashes and session secret:
   ```bash
   npm run hash-passcode
   ```
2. Copy `.env.example` to `.env.local` and paste the generated `USER1_PASSCODE_HASH`, `USER2_PASSCODE_HASH`, and `SESSION_SECRET`.
   *(Leave `TURSO_DATABASE_URL` blank locally to use `file:./local.db`.)*
3. Push the Drizzle schema:
   ```bash
   npm run db:push
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
   - **Desktop unlock**: Press `Alt + V` (or `Ctrl/Cmd + Shift + V`).
   - **Mobile unlock**: Long-press (`1.5s`) the subtle star emblem in the bottom-right corner.

## Free Deployment (Turso + Vercel)

1. Create a free database at [Turso](https://turso.tech/) and grab your `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Push the schema to Turso once from your terminal:
   ```bash
   TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." npm run db:push
   ```
3. Push this repo to GitHub and import it on [Vercel](https://vercel.com/) (Hobby free tier).
4. Add these **Environment Variables** in Vercel Project Settings:
   - `USER1_NAME` (display name for user 1)
   - `USER2_NAME` (display name for user 2)
   - `USER1_PASSCODE_HASH`
   - `USER2_PASSCODE_HASH`
   - `SESSION_SECRET`
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
5. Deploy! On your phone, open the URL in Safari/Chrome and use **Add to Home Screen** for a native PWA feel.
