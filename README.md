# CS2 Skin Desk

Personal CS2 inventory dashboard for valuation, watch/hold/trim signals, upgrade paths, and trade-up review.

## Inventory Fetch

The first version uses the Steam Community inventory shape:

```txt
https://steamcommunity.com/inventory/{STEAM_ID64}/730/2?l=english&count=2000
```

For this to work without cookies, your Steam inventory must be public. If you keep it private, you can add `STEAM_COOKIE` in `.env.local`, but keep that file local and never commit it.

## Pricing

The primary price source is Skinport's bulk item endpoint. The dashboard uses median/suggested/mean estimates instead of individual floors in thin markets. Steam Market `priceoverview` cross-checks thin, high-value quotes and supplies missing prices, with a small request limit to avoid rate limiting.

The default currency is INR:

```txt
PRICE_CURRENCY=INR
STEAM_PRICE_CURRENCY=20
```

If the Steam fallback currency does not match `PRICE_CURRENCY`, fallback prices are skipped so the portfolio total does not mix currencies.

## Run Locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`, enter your SteamID64, and press Sync. Snapshots are saved to `.data/snapshots.json`.

For local-first operation without using the browser sync endpoint:

```bash
npm run sync
```

After the first successful sync, the CLI reuses the latest snapshot's SteamID64 and currency when environment values are not provided. This makes scheduled local syncs work without another configuration file.

If you set `SYNC_TOKEN`, `/api/sync` requires the same value in the `x-sync-token` header. The browser form includes an optional sync token field for local use.

## Sharing Read-Only

You do not need user accounts for a personal dashboard. Friends can load the page as viewers while writes stay protected by `SYNC_TOKEN`.

For local-only use, keep:

```txt
SNAPSHOT_STORAGE=file
```

For a hosted deployment, use durable snapshot storage so price history survives deploys and server restarts:

```txt
SNAPSHOT_STORAGE=vercel-blob
SNAPSHOT_BLOB_PATH=cs2-skin-desk/snapshots.json
BLOB_READ_WRITE_TOKEN=...
SYNC_TOKEN=...
```

The Blob store should be private. The app reads snapshots server-side and renders the dashboard; visitors do not need the Blob token. Only sync writes need `SYNC_TOKEN`.

## Recommendation Framework

- Fetch CS2 inventory assets and descriptions.
- Normalize market hash names, rarity, collection, exterior, and tradability.
- Price marketable items.
- Save local snapshots for trend history.
- Score holdings with momentum, liquidity, duplicate value, and trade-up eligibility.
- Surface watch, hold, trim, upgrade, and trade-up queues.

`WATCH` means momentum review, not automatic purchase advice.

Trade-up EV is deliberately conservative in this first version: it detects eligible input buckets, then flags that float inspection and output pool pricing are required before acting.
