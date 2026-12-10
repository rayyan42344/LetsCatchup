# LetsCatchup

A social network for businesses of every size, where every connection starts with a real meeting.

A visitor scans a stall's QR code and both sides are connected, marked **Met in person**. The visitor keeps the moment their way (a selfie, a voice note, a photo with the price), says how the visit felt on a sad-to-happy slider, and can find the seller again weeks later to follow, message or order. Printed business cards can be scanned and saved too.

Built for the Tatweer Hackathon, Track 2: Community, "From visitors to opportunity", Al Dhafra region, Abu Dhabi.

## Live

- **Clickable prototype:** [letscatchup1.theloopboard.com](https://letscatchup1.theloopboard.com), the full design to tap through
- **Working app:** letscatchup.theloopboard.com (coming soon)

## What's here

| Folder | What it is |
|---|---|
| `apps/web` | The web app (React, Vite, installable as a PWA) |
| `apps/api` | The API (Hono on Cloudflare Workers, D1 database, R2 for photos) |
| `packages/shared` | Types and checks used by both |
| `prototype` | Clickable prototype of the full design. Open `prototype/index.html` in a browser |
| `brand` | Logo files (SVG) and brand guidelines. Open `brand/index.html` |

## Working app today

- Sign in with a one-time email code, no password
- Personal profile or business page, with a menu and prices
- Rotating personal QR code and a fixed stall code; one scan connects both ways
- Moments with photos and notes, private by default
- Search your network and discover businesses
- Shareable business card page, with "save contact"
- Scans saved offline and sent when back online

## Run it locally

You need Node 20+ and pnpm.

```
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars
pnpm db:migrate:local
pnpm dev
```

The web app runs on http://localhost:5173 and the API on http://localhost:8787.

Tests run against a running API:

```
API_URL=http://localhost:8787 pnpm --filter @lcu/api test
```

## Licence

Copyright (C) 2026 the LetsCatchup team (github.com/rayyan42344).

The code is open source under the [GNU AGPL v3.0](LICENSE). If you use or change it, including to run it as a website, you must publish your full source code under the same licence and keep this copyright notice.

The LetsCatchup name and logo are not covered by the licence. See [TRADEMARKS.md](TRADEMARKS.md).

Prototype photos are from Unsplash, see `prototype/img/CREDITS.md`.
