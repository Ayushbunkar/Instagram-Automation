# Meta App Review Guide

While your app is **Unpublished (Development Mode)**, only accounts listed under **App roles (Admin / Developer / Instagram Tester)** can trigger live webhooks and receive automated DMs.

To serve external Instagram creators in production:
1. Add **Privacy Policy URL** and **Terms of Service URL** under **App settings → Basic**.
2. Record screencasts showing:
   - User connecting via official Instagram Login OAuth (`instagram_business_basic`)
   - Configuring a Comment-to-DM rule and receiving a private reply (`instagram_business_manage_comments`, `instagram_business_manage_messages`)
3. Submit for **App Review** in Meta Developer Dashboard and switch the app to **Live** once approved.
