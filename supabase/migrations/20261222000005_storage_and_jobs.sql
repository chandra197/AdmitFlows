-- Logos, staff photos, brochures and fee PDFs. Public to read, because parents open the
-- brochure links without a login. Only the website's server can add files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('college-files', 'college-files', true, 10485760, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Calls a job on the website. Does nothing until site_url and jobs_secret are added to Supabase Vault.
create function call_website_job(p_job text) returns void
language plpgsql security definer set search_path = '' as $$
declare site text; secret text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'jobs_secret';
  if site is null or secret is null then return; end if;
  perform net.http_post(url := rtrim(site, '/') || '/api/jobs/' || p_job, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret), timeout_milliseconds := 90000);
end $$;
revoke execute on function call_website_job(text) from public, anon, authenticated;

-- Supabase Cron runs on UTC. India is 5:30 ahead.
select cron.schedule('missed-follow-ups', '45 18 * * *', 'select public.mark_missed_follow_ups()'); -- 12:15 AM
select cron.schedule('due-messages', '30 0 * * *', 'select public.create_due_messages()');           -- 6:00 AM
-- 7:00 PM, with two retries. A report that already went out is not sent again.
select cron.schedule('daily-report', '30,40,50 13 * * *', $$select public.call_website_job('daily-report')$$);
