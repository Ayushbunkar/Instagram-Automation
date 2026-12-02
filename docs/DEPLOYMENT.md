# Vercel Deployment Guide

1. Push this repository to GitHub (`.env` is gitignored; never commit secrets).
2. Import the project in **Vercel**.
3. Configure **Environment Variables** from `.env.example`:
   - `NEXT_PUBLIC_APP_URL` = `https://<your-domain>.vercel.app`
   - `DATABASE_URL` = Supabase Transaction Pooler URL (port `6543` with `?pgbouncer=true` or direct `5432`)
   - `AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`
   - `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `META_VERIFY_TOKEN`
4. `vercel.json` automatically configures `/api/cron/process-jobs` to retry failed webhook jobs every 15 minutes.
5. Run `npm run db:push` against production DB before serving live traffic.
