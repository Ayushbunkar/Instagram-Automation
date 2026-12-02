# ReelPilot — Instagram Comment-to-DM Automation Platform

ReelPilot is a full-stack SaaS platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Drizzle ORM**, and **PostgreSQL (Supabase)** using the official **Meta Instagram Platform APIs**.

## Features

- **Workspace & Session Auth**: Email signup, login, logout, password reset tokens, and multi-workspace switching.
- **Official Meta Instagram Login OAuth**: Encrypted token storage (AES-256-GCM), long-lived token exchange, and real-time Reels/Posts sync.
- **Instagram Content Library**: Visual grid of Reels & Posts with caption search, filters, and one-click automation attachment.
- **Visual Automation Builder**:
  - **Any Comment** triggers
  - **Keyword Matching** (`exact`, `contains`, `whole_word`, `OR`/`AND`, case-sensitivity)
  - **Incoming DM Keywords** & fallback responses
  - **Multi-Trigger** automations
  - Optional randomized **Public Comment Replies**
  - **Private DM** editor with `{{username}}`, optional link buttons, and tracked PDF/file attachments
- **Files & Resources**: Upload PDFs, images, ZIPs, or external links with tracked `/r/[slug]` click analytics.
- **Idempotent Webhook Engine + Durable Job Queue**: `GET/POST /api/webhooks/instagram` with `X-Hub-Signature-256` verification, deduplication, and Vercel Cron retry (`/api/cron/process-jobs`).
- **Simulation Mode**: Explicitly labelled local test mode for verifying flows before Meta App Review.

## Quick Start

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY`, and Meta credentials.
2. Push database schema:
   ```bash
   npm run db:push
   ```
3. Run development server:
   ```bash
   npm run dev
   ```
4. Run tests:
   ```bash
   npm test
   ```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Meta Developer Setup](docs/META_SETUP.md)
- [Webhook Setup](docs/WEBHOOK_SETUP.md)
- [Vercel Deployment](docs/DEPLOYMENT.md)
- [Meta App Review Guide](docs/APP_REVIEW.md)
