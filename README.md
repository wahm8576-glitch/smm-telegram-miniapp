# SMM WAHM Telegram Mini App

A bilingual (Arabic/English) Telegram Mini App for one active service—TikTok comment likes—with user profiles, points, order tracking, admin-managed social tasks, referral tracking, and Telegram Stars top-ups. Admin access is restricted to Telegram ID `8349168441`.

## Run locally

```sh
npm install
TELEGRAM_BOT_TOKEN='your bot token' npm start
```

Open the app through its Telegram Web App context. Protected API requests require signed, fresh Telegram `initData`; without a bot token, account and admin APIs intentionally remain disabled.

## Features in this review build

- SMM WAHM branding, Arabic/English language toggle, and light/dark theme.
- Profile editing, balance and activity statistics, order history, referral link, task submissions, and Telegram Stars package display.
- The only customer-facing SMM service is TikTok comment likes. Other service categories are not exposed as active services.
- Admin controls for the service name, provider service ID, point price, allowed quantity range, and enabled state; order statuses and point adjustments; social-task creation and review; and editable Stars packages plus the custom points-per-Star rate.
- Provider URL and API key entry in the admin panel. The API key is encrypted before storage and is never returned by an API. This build does **not** send orders to a provider because the provider and its API protocol have not been supplied/confirmed.
- Telegram channel/group tasks can check the authenticated Telegram user's membership directly through `getChatMember`; the user does not submit a link or proof. The bot must be an administrator in the target chat.
- Admins can store a complete TikTok cookie export encrypted in the configured persistence backend (Firestore in production) and test the web session. Cookies are never returned by an API. The test does **not** enable inbox reading or automatic follow verification; TikTok does not provide a general-purpose official API for those personal-account checks.
- Order cost is reserved in points when a priced order is submitted; rejecting an order returns those points exactly once.
- Stars invoices use Telegram's `XTR` currency. Points are credited only after a matching, verified Telegram successful-payment update reaches `/api/telegram/webhook`.

## Server configuration needed

Configure these values in the hosting service before relying on protected production data:

- `TELEGRAM_BOT_TOKEN`: the bot token for this Mini App.
- `PROVIDER_SETTINGS_SECRET_FILE`: path to a secret file containing a random encryption secret of at least 16 characters; alternatively set `PROVIDER_SETTINGS_SECRET` directly. Back up the secret securely: changing it makes existing encrypted keys unreadable.
- TikTok session storage uses the same encryption secret. If it is missing, TikTok cookies cannot be saved. Treat exported TikTok cookies like a password and revoke the session from TikTok if it is exposed.
- `TELEGRAM_WEBHOOK_SECRET`: a random webhook secret matching Telegram's secret-token character restrictions. Telegram Stars payment confirmation is disabled until this is set and payment updates reach this app's webhook.
- `TELEGRAM_STARS_ENABLED`: keep this `false` until the payment webhook has been configured and verified; set it to `true` only after successful payment updates are reaching this app.
- Optional `TELEGRAM_BOT_USERNAME`: defaults to `UrlHackerBot`, used to build referral links.
- `DATA_FILE`: defaults to `./data/store.json`.

Do not replace or reconfigure an existing bot webhook until the bot's current webhook and update-handling setup are checked. If another service already owns the bot webhook, that service must securely forward the needed payment updates or coordinate a shared update handler. Do not enable Stars or create invoices before this is tested. No webhook was changed as part of this code update.

The provider panel accepts an HTTPS API URL and stores an encrypted API key. The provider's service ID is editable on the TikTok comment-likes service. The actual order adapter must be implemented only after the selected provider's API format is known; this review build does not make paid provider calls.

## Storage and deployment

Production requires Firestore. Place the Firebase service-account credential JSON in a hosting secret file and point `GOOGLE_APPLICATION_CREDENTIALS` to its path; set `FIRESTORE_PROJECT_ID` to the project ID. For the existing Render deployment, the two file paths are `/etc/secrets/firebase-service-account.json` and `/etc/secrets/provider-settings-secret`. In Firestore mode the server never reads or creates `DATA_FILE`; it loads existing collections before committing default service changes. Startup fails instead of listening if that initial durable load/commit fails.

The local JSON file remains available only for development. Render Free instances have ephemeral storage, so do not use local JSON for production balances or payments. Durable writes are queued per process; if a Firestore write is rejected, the process fails closed and API responses return HTTP 503 rather than acknowledging an uncommitted mutation.

Each persistence operation commits a full application-state snapshot, so keep exactly one instance: multiple replicas can overwrite one another's stale state. As data grows, full-state reads and transaction size can reach Firestore quota or transaction limits; replace this model with targeted atomic operations before scaling. Firestore storage is durable, but without separately configured backups it does not protect against accidental deletion.

The migration from the earlier ephemeral store may be partial if the original file cannot be exported.
