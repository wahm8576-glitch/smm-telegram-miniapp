# SMM Hub Telegram Mini App

A standalone Arabic, right-to-left Telegram Mini App for service categories, order submission and status tracking, editable display profiles, a points ledger, and admin operations restricted to Telegram user ID `8349168441`.

## Run locally

```sh
npm install
TELEGRAM_BOT_TOKEN='your bot token' npm start
```

Open it through Telegram's Web App context. The backend verifies Telegram `initData` signatures and freshness on every protected API request. Without a bot token, protected APIs remain disabled; this is deliberate so the admin ID cannot be spoofed outside Telegram.

## Render setup

Deploy this repository as a Node web service. Configure `TELEGRAM_BOT_TOKEN` with the token of the dedicated bot chosen for this Mini App. Add the Render URL to that bot's Mini App settings in BotFather. Do not reuse a token from an unrelated bot.

## Current first-version behavior

- Users can view/edit their display name and short bio; Telegram username/ID come from verified Telegram data.
- Users can see catalog categories, submit orders with a URL and quantity, and track status.
- The app does not connect to an SMM provider and does not charge or deduct points automatically.
- The designated admin can add/disable services, update order states, and add/deduct user points with a reason.
- Initially there are no sample/advertised services; the admin adds the real service definitions before users can order.

## Storage

The first version stores JSON in `DATA_FILE` (`./data/store.json` by default) with atomic file replacement. Render Free instances do not provide a durable disk across redeploys/restarts. For real customer/order data, attach a persistent disk or connect a database before relying on production data; database provisioning is intentionally not included in this free first deployment.
