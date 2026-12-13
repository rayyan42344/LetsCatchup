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

## Working app (v1.0)

- First start in English or Arabic: welcome, a four-screen intro shown once, then personal, business or home business
- Look around without an account (Explore, events, business and person pages, menus, posts); sign-in is asked only on save, follow, react, order, message or partner, and then the action carries on
- Scanning a QR or opening a shared link goes straight to that page with one Save button; a scan made before signing in still counts as met in person for half an hour
- Home is never empty: discovery, businesses loved by real visitors, an event card while one is on, and for businesses a setup checklist that ticks itself
- One-line first-time tips, one at a time, with Show tips again in Profile, Account
- Sign in with a one-time email code, no password
- Personal profile or business page with logo, cover photo, menu and prices
- Rotating personal QR code and a fixed business code; one scan connects both ways, marked Met in person
- Moments your way: text, photo, selfie, voice note, short video, price, and who can see it (only me, me and them, everyone). Public moments with a photo or video show on a business page only after the business approves
- Sad-to-happy slider after meeting in person; a page shows the share of visits that felt good once 3 people have rated
- Reactions on business pages, follows, and posts reaching people met, followers or everyone
- Experience posts from personal profiles (who you met, what you bought, where you went), private by default, for followers or everyone; tag a shop or a person you met, with Met in person and Ordered badges, and Everyone posts show on the shop's Reviews
- Order from a page, a menu item or a post; partner requests between businesses; an order thread with status, delivery fee and the seller's payment link
- Activity with an unread bell, block and report, admin review of reports
- Explore by category and event, paper cards read with the camera in English and Arabic
- Print-ready 85 x 55 mm card with the QR on the back, one card or 10 on A4
- Download all your data or delete your account from Profile, Account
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
pnpm --filter @lcu/web test
```

Settings in `apps/api/.dev.vars` (and as Worker secrets when deployed):

- `RESEND_API_KEY` and `EMAIL_FROM` send sign-in codes and new-order emails. With `DEV_SHOW_CODES=true` (local only, never in production) the code comes back in the response for testing.
- `ADMIN_EMAILS` (comma separated) can open Review reports in Profile, Account.
- `WRITE_LIMIT_PER_MINUTE` caps writes per user (default 60).

`VITE_SUPPORT_EMAIL` at build time puts a contact address on the privacy and terms pages.

The app Worker is named `letscatchup`; the prototype runs on its own Worker (`letscatchup-`), so deploying the app never replaces the prototype site. See [DEPLOY.md](DEPLOY.md) to put it live.

## Licence

Copyright (C) 2026 the LetsCatchup team (github.com/rayyan42344).

The code is open source under the [GNU AGPL v3.0](LICENSE). If you use or change it, including to run it as a website, you must publish your full source code under the same licence and keep this copyright notice.

The LetsCatchup name and logo are not covered by the licence. See [TRADEMARKS.md](TRADEMARKS.md).

Prototype photos are from Unsplash, see `prototype/img/CREDITS.md`.
