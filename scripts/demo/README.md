# Demo content

Migration `apps/api/migrations/0005_demo_content.sql` adds made-up accounts, posts, follows, visits, orders and ratings
so the app doesn't look empty for the hackathon. All business names are invented.
It is built by `scripts/demo/build_seed.py`; edit that file and run it again rather than editing the SQL by hand.

Migration `0006_demo_menus.sql` adds their menus.

Demo accounts: dunebrew, sidrastreetkitchen, loomandlantern, noorthreads, hennabymaya, ghaftreepantry, framesbyomar, sara.k, adil.m.
Every demo profile and post has `is_demo = 1`. The flag never shows in the app.

Migration `0008_demo_accounts.sql` (built by `scripts/demo/build_trial.py`) adds two shared accounts that sign in with no code:
`personal@trial.com` (Layla H., layla.h) and `business@trial.com` (Majlis Tea House, majlisteahouse). See "Demo accounts" in DEPLOY.md.

## Removing it

Copy `scripts/demo/remove.sql` to a new migration (for example `apps/api/migrations/0006_remove_demo.sql`), commit and push.
The deploy applies it. Or run it by hand:

    npx wrangler d1 execute letscatchup --remote --file scripts/demo/remove.sql

Real accounts and their own posts stay. Rayyan's two demo posts are removed too, because they are marked as demo.
