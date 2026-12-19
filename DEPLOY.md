# Going live

The app runs as one Cloudflare Worker, `letscatchup`, on **letscatchup.theloopboard.com**. It serves the web app and the API together. The prototype's Worker was renamed `letscatchup-` and keeps serving the prototype site; nothing here touches it.

## What the Worker expects

| Name | Kind | Value |
|---|---|---|
| `DB` | D1 database | named `letscatchup` |
| `MEDIA` | R2 bucket | named `letscatchup-media` |
| `ASSETS` | Static assets | the built web app (`apps/web/dist`), set up by the config |
| `SESSION_SECRET` | Secret | 64 random letters and numbers. The API refuses to run with fewer than 32. Changing it later only cancels sign-in codes and personal QR codes already on screen |
| `RESEND_API_KEY` | Secret | from Resend, for sign-in codes and new-order emails |
| `ADMIN_EMAILS` | Variable | your email, so you can review reports (comma separated for more) |
| `EMAIL_FROM` | Variable, in the config | `LetsCatchup <hello@theloopboard.com>` |
| `DEV_SHOW_CODES` | Variable, in the config | `false`. Never `true` live |
| `DEMO_LOGIN` | Variable, optional | leave unset to keep the two demo accounts open; `off` closes them (see below) |

## Steps

1. **Database.** Cloudflare dashboard › Storage & Databases › D1 › Create. Name it `letscatchup`. Copy its Database ID into `apps/api/wrangler.jsonc` (`database_id`).
2. **File storage.** R2 › Create bucket › name it `letscatchup-media`. The first time, Cloudflare asks you to turn on R2 and add a payment method. The free tier covers 10 GB.
3. **Email.** Resend › Domains › Add `theloopboard.com`, then add the DNS records it shows (Resend can add them in Cloudflare for you). When the domain shows Verified, go to API Keys › Create, with sending access only. Keep the key for step 6.
4. **Address.** In Cloudflare › theloopboard.com › DNS, make sure there is no existing record for `letscatchup`. Deploying creates it.
5. **Connect the repo.** Workers & Pages › Create › Import a repository › `letscatchup`.
   - Project name: `letscatchup` (it must match `name` in `apps/api/wrangler.jsonc`)
   - Production branch: `v1-launch-build` for now, so `main` and the prototype stay as they are. Switch it to `main` after the pull request is merged.
   - Build command: `pnpm build`
   - Deploy command: `pnpm --filter @lcu/api run deploy:prod` (applies new database migrations, then deploys)
   - Version command (non-production branches): `echo`, so other branches only check that the app builds and never upload anything
   - Root directory: `/` (or leave empty)
   - Changing the production branch doesn't redeploy by itself, and retrying an old build keeps the branch type it had. The next push to the production branch starts a real deploy.
   - If the first deploy stops at the database step with a permission error, give the build's API token D1 Edit access (Settings › Builds › API token) and retry.
6. **Secrets.** When the first deploy finishes: Workers & Pages › `letscatchup` › Settings › Variables and Secrets › Add:
   - `SESSION_SECRET`, type Secret
   - `RESEND_API_KEY`, type Secret
   - `ADMIN_EMAILS`, type Text
   Until `SESSION_SECRET` is in, the app shows "isn't set up yet".
7. **Check.** Open https://letscatchup.theloopboard.com/api/health (it should say `"ok":true`). Then sign in on your phone with your email and look for the code.

From then on, every merge into `main` deploys by itself.

## From a computer instead

With Node 22 and pnpm, after steps 1 to 4:

```
pnpm install
cd apps/api
npx wrangler login
npx wrangler secret put SESSION_SECRET
npx wrangler secret put RESEND_API_KEY
cd ../..
pnpm run deploy
```

## Demo accounts

Two shared accounts sign in with no code, for testers, judges and event visitors:

- `personal@trial.com` opens **Layla H.**, a personal profile with saved people, notes and posts.
- `business@trial.com` opens **Majlis Tea House**, a business with a menu in AED, a card, posts, ratings and an order waiting.

Type either address on the sign-in screen, or tap **Personal** or **Business** under "Just trying it out?".
No code is made and no email is ever sent to them (trial.com belongs to someone else).
Everything works in them as in any account, except deleting the account or its ready-made profile.
Anyone can sign in to them, so anyone sees what is posted or saved there. A demo sign-in lasts one day.

**Turning them off:** Workers & Pages › `letscatchup` › Settings › Variables and Secrets › Add › Text,
name `DEMO_LOGIN`, value `off`, Deploy. Takes effect straight away: the buttons disappear, the two addresses are refused
and everyone already signed in to them is signed out. Delete the variable (or set it to `on`) to open them again.
The config keeps dashboard variables on each deploy (`keep_vars`), so a push doesn't undo it.

**Removing them completely:** `scripts/demo/remove.sql` deletes them along with the rest of the sample content
(see `scripts/demo/README.md`). The accounts are made by migration `0008_demo_accounts.sql`, built by `scripts/demo/build_trial.py`.

## Keeping it healthy

- **Backups:** D1 keeps 30 days of history (Time Travel). Restore with `npx wrangler d1 time-travel restore letscatchup --timestamp=<time>`.
- **Errors:** Workers & Pages › `letscatchup` › Logs (turned on in the config).
- **Uptime:** point any uptime checker at `/api/health`. It returns 503 if the database can't be reached.
