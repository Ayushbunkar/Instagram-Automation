# Meta Developer Dashboard Setup

1. Go to [Meta for Developers](https://developers.facebook.com/) and open your app.
2. Under **Use cases**, ensure **Manage messaging & content on Instagram** is added.
3. Click **Customize** → **Permissions and features** and add:
   - `instagram_business_basic`
   - `instagram_business_manage_comments`
   - `instagram_business_manage_messages`
4. Open **API setup with Unified login**:
   - Connect your **Meta Business Portfolio**.
   - Click **Create new configuration** and register your **Redirect URL**:
     `https://<your-vercel-domain>/api/instagram/oauth/callback`
5. In **App roles → Roles**, add your Instagram Professional account as an **Instagram Tester** and accept the invite in Instagram Settings → Website permissions → Apps and websites → Tester invites.
6. Copy **App ID** and **App Secret** from **App settings → Basic** into your `.env` / Vercel environment variables (`META_APP_ID`, `META_APP_SECRET`).
