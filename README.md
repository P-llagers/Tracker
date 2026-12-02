# Thesis Tracker

A shared web app for the AGOS thesis team. It replaces the Google Sheet for tracking components, expenses, testing, contributions and who's in charge of what. It works on phones and laptops, and you can add it to your phone's home screen like an app.

**Stack:** Next.js 16 · Supabase (Postgres database, login codes, file storage) · Gmail SMTP for notification emails · free hosting on Vercel.

## What it does

| Page | What's there |
|---|---|
| **Home** | Total spent, cost per member, received and tested counts, budget bar, a "needs attention" list (faulty parts, items to order, untested parts, who owes money), spending by category, recent activity |
| **Components** | Search and filter by status, category and test result. Change the order status or test result straight from the list. Each item has quantity bought vs. needed, unit price, shipping, supplier link, who paid, who's in charge, notes, **receipts and photos**, and a full change history |
| **Money** | Equal-split settlement (contributed, share, balance), the contribution and refund ledger, a "Remind" button that emails someone what they owe, and the common-fund balance |
| **Team** | Add members (they get an invite email). Roles: **Admin**, **Member** and **Viewer** (e.g. your adviser, who can look but not edit). Choose who shares costs, and deactivate people |
| **Activity** | Every change, who made it and when |
| **Settings** | Your name and which emails you get, a test email, team settings and budget, CSV exports (handy for your Chapter 3 bill of materials) |

**Emails:** each member chooses which topics to get (components & orders, testing, money, team). Assignment emails ("you're in charge of…") and payment reminders are always sent. By default you don't get emails about your own changes.

**How the money works:** each member's share = total spent ÷ the members who share costs. Items still marked *To order* don't count yet. An item marked *paid by* a member counts as that member's contribution. All amounts are stored in centavos, so the split always adds up exactly. Leftover centavos go one each to the earliest-added members, which is why the imported data shows the sheet's ₱0.01 "pool deficit" as one person owing ₱0.01.

---

## Setup (about 20 minutes, one time)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com) → **New project** (the free plan is fine). Pick the Singapore region; it's closest to the Philippines.
2. Open **SQL Editor → New query**, paste the whole contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. This creates the tables, locks them down, and creates the private `attachments` storage bucket.
3. Open **Project Settings → API Keys** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Secret key → `SUPABASE_SECRET_KEY` (**keep this private**; never put it in client code or commit it)

### 2. Set up the sign-in emails (Supabase Auth)
Sign-in uses a 6-digit code sent by Supabase. Supabase's built-in mailer only delivers to your Supabase org's own members and is heavily rate-limited, so connect your Gmail:

1. **Create a Gmail App Password:** Google Account → Security → turn on 2-Step Verification → **App passwords** → create one called "Thesis Tracker". Copy the 16-character password.
2. Supabase → **Authentication → Emails → SMTP Settings** → enable custom SMTP:
   - Host `smtp.gmail.com`, port `465`, username = your Gmail address, password = the app password
   - Sender email = your Gmail address, sender name e.g. `AGOS Tracker`
3. Supabase → **Authentication → Emails → Templates → Magic Link**. Replace the body so it sends the code:
   ```html
   <h2>Your sign-in code</h2>
   <p>Enter this code in the tracker:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
   <p>It expires soon. If you didn't try to sign in, ignore this email.</p>
   ```
4. Supabase → **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". The app creates logins itself when an admin adds a member, so this blocks strangers from creating accounts.

### 3. Run it on your computer
This project uses **pnpm** (version pinned in `package.json` → `packageManager`). If you don't have it: `npm install -g pnpm`.
```bash
pnpm install
cp .env.example .env.local      # then fill in the values (see below)
pnpm dev                        # open http://localhost:3000
```
Other scripts: `pnpm build` (production build), `pnpm typecheck`. Add packages with `pnpm add <name>`, not `npm install`, so `pnpm-lock.yaml` stays the only lockfile.
In `.env.local`, fill in the three Supabase values. For notification emails, also set `SMTP_USER` (your Gmail) and `SMTP_PASS` (the same app password). If you leave SMTP blank, notification emails are printed in the terminal instead, which is fine for testing.

The first visit opens **Set up your tracker**: put your name and email in the first row (you become admin), add your teammates, and leave **Import our Google Sheet data** ticked to load the 18 components and each person's ₱1,996.33 contribution.

### 4. Put it online (Vercel, free)
1. Push this folder to a **private** GitHub repo. `.env.local` is already git-ignored.
2. On [vercel.com](https://vercel.com): **Add New → Project** → import the repo. Vercel detects pnpm from `pnpm-lock.yaml` automatically.
3. Under **Environment Variables**, add everything from your `.env.local`, plus:
   - `ADMIN_EMAIL` = the email that will run setup (required in production, so nobody else can claim admin)
   - `APP_URL` = your site address, e.g. `https://agos-tracker.vercel.app` (used for links in emails)
4. Deploy. In Supabase → **Authentication → URL Configuration**, set **Site URL** to the same address.
5. Open the site on your phone → browser menu → **Add to Home Screen**.

> If you set up locally first, the data is already in Supabase, because local and online use the same database. The online site goes straight to sign-in.

---

## Day-to-day tips
- **Changed something on the sheet's numbers?** The LiPo row in the sheet said 4 × ₱233 but totalled ₱466. It was imported as 4 × ₱116.50 to keep the ₱5,989 total. Fix the unit price if that's wrong.
- **Adviser access:** add them on the Team page as **Viewer** with "Shares costs" off.
- **Someone left the group:** deactivate them (their history stays). Turn off "Shares costs" if they shouldn't be in the split anymore.
- **Free Supabase projects pause after a week with no activity.** If the site errors after a break, open the Supabase dashboard and click **Restore**.

## Project layout
```
supabase/schema.sql        database tables, security and storage bucket (run once in Supabase)
src/proxy.ts               keeps the Supabase login cookie fresh
src/lib/                   data access, money math (finance.ts), auth, email, notifications
src/actions/               server actions: every create/update/delete (role checks happen here)
src/app/(app)/             the signed-in pages: home, items, money, team, activity, settings
src/app/login, setup       sign-in with email code; first-time setup
src/app/export/[kind]      CSV downloads
```

**Security model:** the browser never talks to the database. Every table has row-level security on with no policies, and all reads and writes go through server code that uses the secret key and checks the member's role first. Files are in a private bucket and are shown through short-lived signed links.
