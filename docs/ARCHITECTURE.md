# ReelPilot Architecture

## Stack
- **Frontend**: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Lucide Icons.
- **Backend**: Next.js Route Handlers with Zod validation.
- **Database**: PostgreSQL (Supabase Pooler compatible via `prepare: false` in `postgres-js`) + Drizzle ORM (`src/db/schema.ts`).
- **Security**: HTTP-only session cookies (`sessions`), bcryptjs password hashing, AES-256-GCM token encryption (`src/lib/crypto.ts`), HMAC-SHA256 Meta webhook signature verification.

## Directory Structure
- `src/db/` — Drizzle schema (21 normalized tables) and PostgreSQL connection.
- `src/lib/` — Auth, crypto, rate limiting, and shared utilities.
- `src/services/instagram/` — Official Meta Instagram API services (`auth`, `account`, `media`, `comment`, `messaging`, `webhook`).
- `src/services/automation/` — Pure keyword/condition matcher (`matcher.ts`) and execution engine (`engine.ts`).
- `src/app/api/` — REST & Webhook route handlers.
- `src/app/dashboard/` — 10-section SaaS dashboard + mobile drawer & bottom nav.
