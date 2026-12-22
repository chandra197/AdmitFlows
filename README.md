# AdmitFlows

Admission CRM for junior colleges. One website, one database, many colleges, each seeing only its own data.

Built with Next.js, TypeScript, Tailwind and Supabase (Postgres, sign-in and file storage). To put it online, follow [docs/SETUP.md](docs/SETUP.md).

## Where things are

| Place | What it holds |
|---|---|
| `supabase/migrations/` | The database: tables, business rules, onboarding, access rules, scheduled jobs |
| `src/app/admin/` | The AdmitFlows control panel: colleges and onboarding |
| `src/app/(auth)/` | College login, new password, choose profile, PIN |
| `src/app/(workspace)/` | What a college uses: dashboard, leads, follow-ups, reports, settings |
| `src/app/api/jobs/daily-report/` | Sends the 7 PM email. Supabase calls it |
| `src/app/c/` | Brochure and fee links that parents open |
| `src/lib/`, `src/components/` | Shared code and shared parts of pages |
| `tests/` | `unit` (small functions), `db` (rules and privacy), `e2e` (a real browser) |

## How it works

- **Sign-in.** Each college has one login. After it, a person opens their own profile with a PIN. The database ties that profile to that one device, so it always knows who did what.
- **Privacy between colleges.** Every row has a `college_id`, and the database itself refuses rows of another college (row level security in `04_access.sql`). `tests/db/access.test.ts` checks every table. A new table fails that test until it is added there.
- **Rules live in the database.** Lead numbers, the follow-up clock, lead history and who may do what are in `02_functions.sql`, so no page can skip them.
- **Keys stay on the server.** The browser never talks to Supabase directly.
- **Scheduled work** runs in Supabase Cron: missed follow-ups at 12:15 AM, messages due at 6:00 AM, report at 7:00 PM (retried at 7:10 and 7:20), India time.

## Run it on a computer

Needs Node 22 and Docker.

```bash
npm ci
npx supabase start            # prints the local address and keys
cp .env.example .env.local    # fill in from "npx supabase status", SITE_URL=http://localhost:3000, any JOBS_SECRET
npm run seed                  # a made-up college, prints its login and PINs
npx tsx scripts/create-admin.ts you@example.com a-long-password "Your Name"
npm run dev                   # http://localhost:3000, control panel at /admin
```

## Test it

```bash
npm run lint && npm run typecheck && npm test
npm run test:db
npm run build && npm run test:e2e
```

The browser test of the 7 PM email needs `RESEND_API_KEY=local-test` and `RESEND_API_URL=http://127.0.0.1:4010` in `.env.local`.

## Change the database

Never edit a migration that has already reached Dev or Prod. Add a new one with `npx supabase migration new what_it_does`, test it with `npx supabase db reset`, then run `npm run types`.

## From a change to the colleges

Push to `dev`. The tests run, then the Dev database and website update. Try it there, then merge `dev` into `main`, and the same happens for Prod.
