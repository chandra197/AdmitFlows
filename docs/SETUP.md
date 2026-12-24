# Putting AdmitFlows online

Do the whole list once for **Dev** (branch `dev`), then again for **Prod** (branch `main`). Type keys and passwords straight into the websites named here. Don't send them to anyone, or put them in the code.

## 1. Supabase (database and sign-in)

1. Create a project named `admitflows-dev` (later `admitflows-prod`). Region: **Southeast Asia (Singapore)**. It can't be changed later. Save the database password in a password manager.
2. **Authentication > Sign In / Providers**: keep Email on, and turn **off** "Allow new users to sign up". Colleges are created from the control panel only.
3. **Authentication > Sessions**: leave "Single session per user" **off**, because staff share the college login on several devices.
4. **Authentication > Rate Limits**: raise "sign-ups and sign-ins" to 300. All colleges reach Supabase through one website address, so they share this limit.
5. **Connect > Session pooler**: copy the connection string and replace `[YOUR-PASSWORD]` with the database password. If the password has symbols such as `@`, `#` or `/`, the string won't work as it is, so choose a password with only letters and numbers. This is the `DB_URL` below.

## 2. GitHub (code, tests and backups)

In the repository, open **Settings > Secrets and variables > Actions**. Stay on the **Secrets** tab, not Variables, and press **New repository secret** for each of these. For Dev, only `DEV_DB_URL` is needed. Add the others when you set up Prod.

| Name | Value |
|---|---|
| `DEV_DB_URL`, `PROD_DB_URL` | The two connection strings from step 1 |
| `PROD_SUPABASE_URL`, `PROD_SUPABASE_SECRET_KEY` | From Prod: Project Settings > API Keys |
| `BACKUP_PASSWORD` | A long password you make up. **Without it no backup can be opened**, so keep it in your password manager |

Run **Actions > Test and update** on the branch. This creates the tables.

## 3. Render (the website)

1. **New > Blueprint**, choose the repository and the branch `main`. For Dev, keep the Blueprint path `render.yaml`. It creates `admitflows-dev`, which is free. For Prod, make a second Blueprint later with the path `render-prod.yaml`. It creates `admitflows`, which is paid.
2. It asks for these values:

| Name | Value |
|---|---|
| `SUPABASE_URL` | The Project URL in the matching Supabase project, such as `https://abcdefgh.supabase.co`. It is in the **Connect** window |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys. Starts with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The same page. Starts with `sb_secret_`. Keep it private |
| `SITE_URL` | The website's address: `https://admitflows-dev.onrender.com`. If Render gives it a slightly different address, correct this on the website's **Environment** page |
| `JOBS_SECRET` | A long random text you make up, 40 or more letters and numbers. Keep it in your password manager. Different for Dev and Prod |

Later, on the website's **Environment** page, you can add `RESEND_API_KEY` and `REPORT_FROM_EMAIL` (step 5), and `SUPPORT_CONTACT`, which colleges see on the login page if they need help.

The free Dev website goes to sleep when nobody uses it, so its first page is slow.

## 4. Your own control-panel login

1. Supabase > **Authentication > Users > Add user**: your email and a long password, with "Auto Confirm User" ticked.
2. Supabase > **SQL Editor**, with your email and name:

```sql
insert into platform_admins (user_id, name)
select id, 'Your Name' from auth.users where email = 'you@example.com';
```

Supabase answers "Success. No rows returned" even when this worked. To check, run `select name from platform_admins;`. If your name is missing, the email didn't match the user from step 1.

3. Sign in at `/admin` on the website.

## 5. The 7 PM report

1. Create a Resend account, add your domain, and create an API key. On the website's **Environment** page in Render, add `RESEND_API_KEY` with the key, and an address on that domain in `REPORT_FROM_EMAIL`, such as `AdmitFlows <reports@yourdomain.in>`. Until a domain is added, Resend only sends to your own address.
2. Tell Supabase where the website is. In the **SQL Editor**, with the same `JOBS_SECRET` as on Render:

```sql
select vault.create_secret('https://YOUR-SITE', 'site_url');
select vault.create_secret('YOUR JOBS_SECRET', 'jobs_secret');
```

To test it, run `select call_website_job('daily-report');`. The control panel shows each college's reports on the college's page.

## 6. Spoken follow-up notes

The microphone button stays hidden until the first key is there.

1. **Speech to text:** create an account at [dashboard.sarvam.ai](https://dashboard.sarvam.ai) and make an API key. On the website's **Environment** page in Render, add it as `SARVAM_API_KEY`.
2. **Filling in the note, status and next date:** create an account at [platform.claude.com](https://platform.claude.com), add credit, and make an API key. Add it as `ANTHROPIC_API_KEY`. Without it, the note is only the words that were heard.
3. Save, wait for Render to restart, then open a lead and press **Speak your note**.

To choose between the larger and the smaller Claude model, open **Compare AI models for spoken notes** at the bottom of `/admin`. To use the smaller one, add `NOTES_MODEL` with the value `claude-haiku-5-5`.

Set a monthly spending limit in both accounts. A college can make 400 recordings in 24 hours. The recordings and the text heard are not stored by AdmitFlows, but they pass through these two companies, so the agreement with a college should say so.

## 7. Check before the first real college

- [ ] Onboard a made-up college, sign in, enroll a lead, send yourself the welcome message.
- [ ] Open the brochure link from that message on a phone.
- [ ] Run **Actions > Nightly backup** by hand and see that the restore step passes.
- [ ] In Supabase, **Advisors > Security** shows no errors.

## If something goes wrong

- **A college forgot its password, or its only admin is locked out:** open the college in `/admin` and reset it there.
- **Data was lost:** download the newest backup from **Actions > Nightly backup**, create a new Supabase project, run the migrations (`npx supabase db push --remote="$DB_URL"`), then `scripts/restore.sh`. Add the Vault values from step 5 again and point Render to the new project. Colleges have to sign in again, with the same passwords.
- Backups run once a night, so a restore can lose up to a day of work. Supabase Pro keeps its own daily backups too.
