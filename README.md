# Thesis Tracker

A shared web app where thesis and capstone teams track components, expenses, testing and contributions. It replaces the usual Google Sheet. One website hosts many projects: anyone signs in with their email, creates a project or accepts an invite to one, and switches between projects. It works on phones and laptops, and can be added to a phone's home screen like an app.

**Stack:** Next.js 16 · Supabase (Postgres, email-code login, file storage) · Gmail SMTP for notification emails · free hosting on Vercel · pnpm.

## What it does

| Area | What's there |
|---|---|
| **Your projects** (home) | Every project you're in, with spending and progress, plus pending invitations you can **accept or decline** |
| **Overview** | Total spent, cost per member, received and tested counts, budget bar, a "needs attention" list, spending by category, recent activity, and a getting-started checklist for new projects |
| **Components** | Search and filter. Change order status or test result straight from the list. Each item has quantity bought vs. needed, unit price, shipping, supplier link, who paid, who's in charge, notes, **receipts and photos**, and its full history |
| **Import** (optional) | Upload a **CSV or Excel (.xlsx)** file. Title rows, totals and summary tables are skipped, columns are matched automatically (you can adjust them), and you review every row before saving. A blank template is available |
| **Money** | Equal-split settlement (contributed, share, balance), the contribution and refund ledger, **Remind** emails, and the common-fund balance |
| **Team** | **Invite by email**. People join, and count in the cost split, only after they accept. Roles: **Admin**, **Member**, **Viewer** (e.g. your adviser, read-only). Resend or cancel invites, remove members |
| **Activity** | Every change in the project: who made it and when |
| **Settings** | Your emails from this project, project details and budget, CSV exports, leave or delete the project |

**Emails:** for each project, each person chooses which topics to get (components & orders, testing, money, team). Invitations, assignments ("you're in charge of…") and payment reminders are always sent. You don't get emails about your own changes unless you turn that on.

**How the money works:** a member's share = total spent ÷ the members who share costs. Items still *To order* don't count yet. An item marked *paid by* a member counts as that member's contribution. All amounts are stored in centavos, so the split always adds up exactly.

---

## Setup (about 20 minutes, done once by whoever hosts the site)

### 1. Supabase project
1. [supabase.com](https://supabase.com) → **New project** (free plan; Singapore region is closest to the Philippines).
2. **SQL Editor → New query** → paste all of [`supabase/schema.sql`](supabase/schema.sql) → **Run**. It's safe to run again later, and it upgrades the first version's empty tables automatically.
3. **Project Settings → API Keys** → copy the Project URL, the **Publishable** key and the **Secret** key (keep the secret key private).

### 2. Sign-in emails (Supabase Auth)
Sign-in uses a 6-digit code that Supabase emails. Connect Gmail so it can reach everyone:
1. **Gmail App Password:** Google Account → Security → turn on 2-Step Verification → **App passwords** → create one → copy the 16 letters (no spaces).
2. Supabase → **Authentication → Emails → SMTP Settings** → enable custom SMTP: host `smtp.gmail.com`, port `465`, username and sender = the Gmail address, password = the App Password, sender name `Thesis Tracker`. Ignore the "personal SMTP provider" warning; Gmail is fine for a class.
3. **Authentication → Emails → Templates → Magic Link:** set the subject to `{{ .Token }} is your Thesis Tracker sign-in code` and include `{{ .Token }}` in the body (not the sign-in link).
4. **Authentication → Rate Limits:** the default is 30 auth emails per hour. Raise it if many teams sign in at once.
5. "Allow new users to sign up" can stay **off**. The app creates logins itself when someone requests a code.

### 3. Run it locally
```bash
pnpm install
cp .env.example .env.local      # fill in the Supabase keys and Gmail SMTP_USER / SMTP_PASS
pnpm dev                        # http://localhost:3000
```
Sign in with your email, enter your name, then **New project**. From there you can import a spreadsheet and invite your groupmates.

### 4. Put it online (Vercel, free)
1. Push to GitHub (keep the repo private if you like). `.env.local` is git-ignored.
2. [vercel.com](https://vercel.com) → **Add New → Project** → import the repo. pnpm is detected automatically.
3. **Environment Variables:** everything from `.env.local`, plus `APP_URL` = your site address (e.g. `https://thesis-tracker.vercel.app`) so links in emails work on any device.
4. Deploy. In Supabase → **Authentication → URL Configuration**, set **Site URL** to the same address.
5. Share the link. Anyone can sign in and create their own project; invite links bring people straight into yours.

---

## Tips
- **Importing your old sheet:** in Google Sheets, File → Download → Microsoft Excel (.xlsx) or CSV, then Components → **Import**. If a row's *Total* doesn't match *quantity × unit price*, the total is kept (so the money matches) and the row is flagged for you to check.
- **Contributions** aren't imported; record them on the Money page.
- **Adviser access:** invite them as **Viewer** with "Shares costs" off. They can follow several groups from one account.
- **Someone left the group:** Team → Edit → turn off *Active member*. Their payments stay. Turn off *Shares costs* if they shouldn't be in the split anymore.
- **Free Supabase projects pause after a week with no activity.** If the site errors after a break, open the Supabase dashboard and click **Restore**.

## Project layout
```
supabase/schema.sql              tables, security and storage bucket (run in Supabase)
src/proxy.ts                     keeps the Supabase login cookie fresh
src/lib/                         data access, money math (finance.ts), spreadsheet import (import.ts), auth, email
src/actions/                     server actions: every change, each checking the person's role in the project
src/app/(app)/page.tsx           your projects + invitations
src/app/(app)/p/[projectId]/     one project: overview, items (+ import), money, team, activity, settings
src/app/invite/[token]           accept / decline page behind the email link
src/app/login, welcome           sign-in with an email code; first-time name
```

**Security model:** the browser never talks to the database. Every table has row-level security on with no policies. All reads and writes go through server code that uses the secret key, and every query is scoped to a project the signed-in person is an active member of, with their role checked. Files sit in a private bucket and are shown through short-lived signed links. Invite links store only a hash of their token, expire after 7 days, and only work for the invited email.
