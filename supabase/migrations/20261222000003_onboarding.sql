-- Used only by the AdmitFlows control panel, through the server's private key.

-- Saves one step of the wizard. Everything in a step is saved together or not at all.
create function save_onboarding_step(p_college uuid, p_step int, d jsonb, p_next int) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid := p_college; x jsonb; y text; kid uuid;
begin
  if cid is null then
    insert into colleges (name) values (d->>'name') returning id into cid;
    insert into branding_properties (college_id) values (cid);
  end if;
  perform 1 from colleges where id = cid and status = 'draft' for update;
  if not found then raise exception 'This college is already active'; end if;

  if p_step = 1 then
    update colleges set name = d->>'name', code_prefix = nullif(d->>'code_prefix', ''), phone = d->>'phone',
      email = d->>'email', address = d->>'address' where id = cid;
    delete from college_contacts where college_id = cid;
    for x in select * from jsonb_array_elements(d->'contacts') loop
      insert into college_contacts (college_id, name, designation, phone, email, receives_daily_report, created_at)
      values (cid, x->>'name', x->>'designation', x->>'phone', x->>'email', coalesce((x->>'receives_daily_report')::boolean, false), clock_timestamp());
    end loop;
  elsif p_step = 2 then
    update colleges set expected_leads = (d->>'expected_leads')::int, target_admissions = (d->>'target_admissions')::int,
      college_strength = (d->>'college_strength')::int, total_staff = (d->>'total_staff')::int,
      has_hostel = (d->>'has_hostel')::boolean, has_transport = (d->>'has_transport')::boolean, maps_url = d->>'maps_url' where id = cid;
    delete from college_courses where college_id = cid;
    for x in select * from jsonb_array_elements(d->'courses') loop
      insert into college_courses (college_id, course_name, created_at) values (cid, x->>'name', clock_timestamp()) returning id into kid;
      for y in select * from jsonb_array_elements_text(x->'batches') loop
        insert into course_batches (college_id, course_id, batch_name, created_at) values (cid, kid, y, clock_timestamp());
      end loop;
    end loop;
  elsif p_step = 3 then
    update branding_properties set website_url = d->>'website_url', about_text = d->>'about_text',
      achievements_text = d->>'achievements_text', theme_preset = d->>'theme_preset', logo_path = d->>'logo_path',
      brochure_path = d->>'brochure_path', fee_structure_path = d->>'fee_structure_path' where college_id = cid;
  elsif p_step = 4 then
    delete from professors where college_id = cid;
    for x in select * from jsonb_array_elements(d->'staff') loop
      insert into professors (college_id, name, role, emp_id, phone, email, photo_path, created_at)
      values (cid, x->>'name', x->>'role', x->>'emp_id', x->>'phone', x->>'email', x->>'photo_path', clock_timestamp());
    end loop;
  end if;
  update colleges set onboarding_step = greatest(onboarding_step, p_next) where id = cid;
  return cid;
end $$;

-- Turns a draft into a working college and returns each person's temporary PIN once.
create function activate_college(p_college uuid, p_auth_user uuid, p_login_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c colleges; k college_contacts; pins jsonb;
begin
  select * into c from colleges where id = p_college and status = 'draft' for update;
  if not found then raise exception 'This college is already active'; end if;
  if c.code_prefix is null then raise exception 'Add the college code in step 1'; end if;
  select * into k from college_contacts where college_id = c.id order by created_at limit 1;
  if not found then raise exception 'Add at least one contact in step 1'; end if;
  if not exists (select 1 from college_courses where college_id = c.id) then raise exception 'Choose at least one course in step 2'; end if;

  -- Someone has to be able to open the workspace, so the first contact becomes the admin if nobody is.
  if not exists (select 1 from professors where college_id = c.id and role = 'admin') then
    insert into professors (college_id, name, role, phone, email) values (c.id, k.name, 'admin', k.phone, k.email); end if;

  insert into admission_statuses (college_id, name, category, sort_order) values
    (c.id, 'New', 'open', 1), (c.id, 'Contacted', 'open', 2), (c.id, 'Campus Visit Scheduled', 'open', 3), (c.id, 'Visited', 'open', 4),
    (c.id, 'Fee Discussed', 'open', 5), (c.id, 'Admitted', 'admitted', 6), (c.id, 'Lost', 'lost', 7);

  insert into message_templates (college_id, name, purpose, body) values
    (c.id, 'Welcome', 'welcome', E'Hello {parent}, thank you for your interest in {college} for {student} ({course}).\n\nBrochure: {brochure_link}\nFee structure: {fee_link}\n\nYour counselor is {counselor}, {counselor_phone}. Please call or message for any questions.'),
    (c.id, 'Campus visit', 'timed', E'Hello {parent}, this is {counselor} from {college}. Would you like to visit our campus with {student}? Tell me a day that suits you and I will arrange it.'),
    (c.id, 'About the college', 'timed', E'Hello {parent}, sharing our brochure again for {student}''s {course} admission: {brochure_link}\n\nDo you have any questions about classes, hostel or transport? {counselor}, {counselor_phone}'),
    (c.id, 'Fee details', 'timed', E'Hello {parent}, here is the fee structure for {course} at {college}: {fee_link}\n\nI can explain it on a call whenever you are free. {counselor}, {counselor_phone}');
  insert into message_schedule_steps (college_id, day_offset, template_id)
  select c.id, v.d, t.id from (values (3, 'Campus visit'), (7, 'About the college'), (15, 'Fee details')) v(d, n)
  join message_templates t on t.college_id = c.id and t.name = v.n;

  update colleges set status = 'active', onboarding_step = 5, auth_user_id = p_auth_user, login_id = p_login_id,
    must_change_password = true where id = c.id;
  select jsonb_agg(jsonb_build_object('name', p.name, 'role', p.role, 'pin', issue_temporary_pin(p.id)) order by p.role, p.created_at)
    into pins from professors p where p.college_id = c.id;
  return pins;
end $$;

create function platform_reset_admin_pin(p_professor uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from professors where id = p_professor and role = 'admin' and is_active) then
    raise exception 'Admin not found'; end if;
  return issue_temporary_pin(p_professor);
end $$;

-- Signs a college out on every device, for a password reset.
create function platform_end_sessions(p_college uuid) returns void
language sql security definer set search_path = public as $$
  delete from auth.sessions s using colleges c where c.id = p_college and s.user_id = c.auth_user_id;
  delete from profile_sessions where college_id = p_college $$;

create view platform_college_list with (security_invoker = true) as
select c.id, c.name, c.code_prefix, c.status, c.onboarding_step, c.created_at, c.admission_year, b.logo_path, b.theme_preset,
  (select count(*) from leads l where l.college_id = c.id and l.deleted_at is null) as total_leads,
  (select count(*) from professors p where p.college_id = c.id and p.is_active) as staff,
  (select max(f.completed_at) from follow_ups f where f.college_id = c.id) as last_activity
from colleges c join branding_properties b on b.college_id = c.id;
