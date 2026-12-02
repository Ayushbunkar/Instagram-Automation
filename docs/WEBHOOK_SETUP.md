# Webhook Setup

1. Deploy ReelPilot to Vercel so you have a public HTTPS URL.
2. Set `META_VERIFY_TOKEN` in Vercel Environment Variables (e.g., `reelpilot_verify_token_2026`).
3. In Meta Developer Dashboard → **Use cases → Customize → Configure webhooks**:
   - **Callback URL**: `https://<your-vercel-domain>/api/webhooks/instagram`
   - **Verify Token**: exact value of `META_VERIFY_TOKEN`
4. Click **Verify and save**.
5. Subscribe to:
   - `comments`
   - `messages`
6. Verify incoming events in ReelPilot under **Dashboard → Activity Logs**.
