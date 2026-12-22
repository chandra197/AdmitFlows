-- Who can do what, like ServiceNow ACLs and domain separation.
-- Nothing is open by default: every grant and policy is listed here.

alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Functions a signed-in college may call. PIN and onboarding internals are not on this list.
grant execute on function today_ist(), ist_date(timestamptz), current_college_id(), current_professor_id(), is_college_admin(),
  require_admin(), session_context(), list_profiles(), open_profile(uuid, text), set_own_pin(uuid, text, text), close_profile(),
  reset_pin(uuid), save_staff(uuid, jsonb), move_open_leads(uuid, uuid), set_staff_active(uuid, boolean, uuid),
  create_lead(jsonb), update_lead(uuid, jsonb), log_follow_up(uuid, text, text, uuid), import_leads(text, jsonb, jsonb),
  dashboard_stats(date, date), follow_up_counts(uuid), leader_board(), report_stats(date, date), build_daily_report(uuid, date)
to authenticated;

-- Every staff profile reads these. With no profile open, nothing is visible.
do $$ declare t text; begin
  foreach t in array array['college_contacts','college_courses','course_batches','professors','admission_statuses',
    'message_templates','message_schedule_steps','students','lead_history','messages'] loop
    execute format('grant select on %I to authenticated', t);
    execute format('create policy read on %I for select to authenticated using (college_id = (select current_college_id()) and (select current_professor_id()) is not null)', t);
  end loop;
  -- Admins maintain the setup tables. Staff go through save_staff() instead.
  foreach t in array array['college_contacts','college_courses','course_batches','admission_statuses','message_templates','message_schedule_steps'] loop
    execute format('grant insert, update on %I to authenticated', t);
    execute format('create policy admin_insert on %I for insert to authenticated with check (college_id = (select current_college_id()) and (select is_college_admin()))', t);
    execute format('create policy admin_update on %I for update to authenticated using (college_id = (select current_college_id()) and (select is_college_admin())) with check (college_id = (select current_college_id()))', t);
  end loop;
end $$;
grant delete on college_contacts to authenticated;
create policy admin_delete on college_contacts for delete to authenticated using (college_id = (select current_college_id()) and (select is_college_admin()));

grant select on colleges to authenticated;
grant update (address, phone, email, expected_leads, target_admissions, college_strength, total_staff, has_hostel, has_transport,
  maps_url, follow_up_interval_days, admission_year) on colleges to authenticated;
create policy own_college on colleges for select to authenticated using (id = (select current_college_id()));
create policy admin_update on colleges for update to authenticated using (id = (select current_college_id()) and (select is_college_admin()));

grant select on branding_properties to authenticated;
grant update (college_display_name, header_tagline, theme_preset, logo_path, brochure_path, fee_structure_path, website_url, about_text, achievements_text)
  on branding_properties to authenticated;
create policy own_branding on branding_properties for select to authenticated using (college_id = (select current_college_id()));
create policy admin_update on branding_properties for update to authenticated using (college_id = (select current_college_id()) and (select is_college_admin()));

grant insert (college_id, full_name, student_phone, parent_name, parent_phone, address, city, tenth_board, school_name, whatsapp_consent_at),
  update (full_name, student_phone, parent_name, parent_phone, address, city, tenth_board, school_name, whatsapp_consent_at, whatsapp_opted_out_at)
  on students to authenticated;
create policy staff_insert on students for insert to authenticated with check (college_id = (select current_college_id()) and (select current_professor_id()) is not null);
create policy staff_update on students for update to authenticated using (college_id = (select current_college_id()) and (select current_professor_id()) is not null)
  with check (college_id = (select current_college_id()));

grant select,
  insert (college_id, lead_number, student_id, course_id, batch_id, status_id, enrolled_by, assigned_to, source, is_high_priority, first_note, lost_reason, admission_year, import_id),
  update (course_id, batch_id, status_id, assigned_to, source, is_high_priority, lost_reason, messages_paused_at, deleted_at)
  on leads to authenticated;
create policy read on leads for select to authenticated using (college_id = (select current_college_id()) and (select current_professor_id()) is not null
  and (deleted_at is null or (select is_college_admin())));
create policy staff_insert on leads for insert to authenticated with check (college_id = (select current_college_id()) and (select current_professor_id()) is not null);
create policy staff_update on leads for update to authenticated using (college_id = (select current_college_id()) and (select current_professor_id()) is not null
  and (deleted_at is null or (select is_college_admin()))) with check (college_id = (select current_college_id()));

-- A follow-up can be completed once, under your own name, and is then permanent.
grant select,
  insert (college_id, follow_up_number, lead_id, type, status, due_on, assigned_to, completed_by, completed_at, channel, notes),
  update (status, completed_by, completed_at, channel, notes) on follow_ups to authenticated;
create policy read on follow_ups for select to authenticated using (college_id = (select current_college_id()) and (select current_professor_id()) is not null);
create policy staff_insert on follow_ups for insert to authenticated with check (college_id = (select current_college_id()) and type = 'unscheduled'
  and status = 'completed' and completed_by = (select current_professor_id()) and assigned_to = completed_by
  and exists (select 1 from leads l where l.id = lead_id));
create policy complete_pending on follow_ups for update to authenticated using (college_id = (select current_college_id()) and status = 'pending')
  with check (college_id = (select current_college_id()) and status = 'completed' and completed_by = (select current_professor_id()));

grant update (status, phone, body, sent_by, sent_at) on messages to authenticated;
create policy mark_sent on messages for update to authenticated using (college_id = (select current_college_id()) and status = 'due' and (select current_professor_id()) is not null)
  with check (college_id = (select current_college_id()) and ((status = 'sent' and sent_by = (select current_professor_id())) or (status = 'skipped' and sent_by is null)));

grant select, insert (college_id, direction, done_by, file_name, row_count, skipped_count, row_errors) on data_transfers to authenticated;
create policy admin_read on data_transfers for select to authenticated using (college_id = (select current_college_id()) and (select is_college_admin()));
create policy admin_insert on data_transfers for insert to authenticated with check (college_id = (select current_college_id())
  and done_by = (select current_professor_id()) and (select is_college_admin()));

grant select on lead_list, follow_up_list to authenticated;
-- platform_admins, professor_pins, profile_sessions, daily_reports: no policy, so no college login can read them.
