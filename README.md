# LetsCatchup

Keep the people and small businesses you meet in real life.

Scan a shop's or a person's QR code and you are connected, marked **Met in person**. A walk-in at a stall becomes a follower the shop can reach again, and the visitor can find that shop weeks later to follow, message or order. Reviews carry proof: a post that tags a shop shows whether the writer met them in person or ordered from them.

Built for the Tatweer Hackathon, Track 2: Community, "From visitors to opportunity".

## Live

**Working app: [letscatchup.theloopboard.com](https://letscatchup.theloopboard.com)**

It opens on any phone or computer with no install, and you can look around without an account. It can also be added to the Home Screen like an app.

Clickable prototype of the first design: [letscatchup1.theloopboard.com](https://letscatchup1.theloopboard.com)

## Demo video

[![Watch the 3-minute LetsCatchup demo](docs/demo/demo-poster.jpg)](docs/demo/letscatchup-demo.mp4)

A 3-minute story of one weekend at Liwa Festival, with voiceover: the people Sara meets, why their numbers get lost, and how LetsCatchup keeps them, from the QR scan and paper cards to orders, messages and reviews. Every app screen in it is the live app. [Watch or download the video](docs/demo/letscatchup-demo.mp4).

## Try it in 2 minutes

1. Open [letscatchup.theloopboard.com](https://letscatchup.theloopboard.com) on your phone.
2. Tap **Explore**. Swipe through the events on now in Dubai and the new accounts, then scroll the latest posts.
3. Open [Dunebrew Coffee Cart](https://letscatchup.theloopboard.com/p/dunebrew), a business page with its menu in AED, reviews and posts.
4. Tap **Follow** or **Order**. You are asked to sign in with a code sent to your email, then the action carries on.
   To skip the code, tap **Personal** or **Business** under "Just trying it out?", or type `personal@trial.com` or `business@trial.com`.
   These are shared demo accounts with a ready-made profile: Sara H. and Majlis Tea House.
5. Go to **Profile** and open **My QR**. That is the code someone scans to save you as Met in person.
6. Tap **Scan**, choose **Paper card**, and take or upload a photo of any business card.

## What works today

- **Sign-in** with a one-time code sent by email, no password
- **Personal and business profiles**, each with its own QR code and a print-ready card
- **Scan a QR** to save someone as Met in person, and follow a shop in the same step
- **Paper business cards** read from a photo in English, Arabic, Russian or a mix, with every field editable before saving
- **Experience posts** about a shop, a purchase or a person you met, shared with Only me, Followers or Everyone (private by default). A tag shows **Met in person** or **Ordered** only when that really happened, and a person can be tagged only after meeting in person
- **Business pages** with photos, opening hours, a menu with AED prices and **order requests** with no commission. The seller adds a delivery fee or a payment link in the order thread
- **Explore and search** for people, businesses, menu items, posts and current Dubai events
- **English and Arabic**, with the whole app switching to right-to-left
- Messages and activity, block and report, download or delete your data

## About the sample content

The shops, people and posts in Explore are sample content, marked as demo in the database and set at real Dubai places and events, so the app can be tried right away. They are not tied to Al Dhafra data. The app itself works for any city, market or event.

## Tech and running locally

| Folder | What it is |
|---|---|
| `apps/web` | The web app: React, Vite, Tailwind, installable as a PWA |
| `apps/api` | The API: Hono on a Cloudflare Worker, D1 database, R2 for photos, Workers AI for reading cards |
| `packages/shared` | Types and checks used by both |
| `prototype` | The clickable prototype |
| `brand` | Logo files and brand guidelines |

You need Node 20+ and pnpm.

```
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars
pnpm db:migrate:local
pnpm dev
```

The app runs on http://localhost:5173. To put it live, see [DEPLOY.md](DEPLOY.md).

## Licence

Copyright (C) 2026 the LetsCatchup team (github.com/rayyan42344). Open source under the [GNU AGPL v3.0](LICENSE). The LetsCatchup name and logo are not covered, see [TRADEMARKS.md](TRADEMARKS.md). Sample photos are from Unsplash.
