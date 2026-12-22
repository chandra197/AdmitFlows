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

1. **New > Blueprint**, choose the repository. It reads `render.yaml` and creates `admitflows-dev` (free) and `admitflows` (paid).
2. It asks for these values for each website:

| Name | Value |
|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Project Settings > API Keys in the matching Supabase project |
| `SITE_URL` | The website's address, such as `https://admitflows-dev.onrender.com` |
| `JOBS_SECRET` | A long random text you make up. Different for Dev and Prod |
| `RESEND_API_KEY`, `REPORT_FROM_EMAIL` | From step 5. Leave empty until then |
| `SUPPORT_CONTACT` | What colleges see on the login page if they need help |

The free Dev website goes to sleep when nobody uses it, so its first page is slow.

## 4. Your own control-panel login

1. Supabase > **Authentication > Users > Add user**: your email and a long password, with "Auto Confirm User" ticked.
2. Supabase > **SQL Editor**, with your email and name:

```sql
insert into platform_admins (user_id, name)
select id, 'Your Name' from auth.users where email = 'you@example.com';
```

3. Sign in at `/admin` on the website.

## 5. The 7 PM report

1. Create a Resend account, add your domain, and create an API key. Put the key in `RESEND_API_KEY` on Render, and an address on that domain in `REPORT_FROM_EMAIL`, such as `AdmitFlows <reports@yourdomain.in>`. Until a domain is added, Resend only sends to your own address.
2. Tell Supabase where the website is. In the **SQL Editor**, with the same `JOBS_SECRET` as on Render:

```sql
select vault.create_secret('https://YOUR-SITE', 'site_url');
select vault.create_secret('YOUR JOBS_SECRET', 'jobs_secret');
```

To test it, run `select call_website_job('daily-report');`. The control panel shows each college's reports on the college's page.

## 6. Check before the first real college

- [ ] Onboard a made-up college, sign in, enroll a lead, send yourself the welcome message.
- [ ] Open the brochure link from that message on a phone.
- [ ] Run **Actions > Nightly backup** by hand and see that the restore step passes.
- [ ] In Supabase, **Advisors > Security** shows no errors.

## If something goes wrong

- **A college forgot its password, or its only admin is locked out:** open the college in `/admin` and reset it there.
- **Data was lost:** download the newest backup from **Actions > Nightly backup**, create a new Supabase project, run the migrations (`npx supabase db push --remote="$DB_URL"`), then `scripts/restore.sh`. Add the Vault values from step 5 again and point Render to the new project. Colleges have to sign in again, with the same passwords.
- Backups run once a night, so a restore can lose up to a day of work. Supabase Pro keeps its own daily backups too.
