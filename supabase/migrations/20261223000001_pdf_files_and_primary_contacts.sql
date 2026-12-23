-- 1. PDFs go with a WhatsApp message as files instead of links ---------------
alter table message_templates add attach_brochure boolean not null default false, add attach_fees boolean not null default false;

-- Messages that still have the original wording change from links to files. Messages a college wrote itself stay as they are.
update message_templates set attach_brochure = true, attach_fees = true, body = replace(body, E'\n\nBrochure: {brochure_link}\nFee structure: {fee_link}', '')
  where body like E'%\n\nBrochure: {brochure_link}\nFee structure: {fee_link}%';
update message_templates set attach_brochure = true, body = replace(body, 'admission: {brochure_link}', 'admission.') where body like '%admission: {brochure_link}%';
update message_templates set attach_fees = true, body = replace(body, 'at {college}: {fee_link}', 'at {college}.') where body like '%at {college}: {fee_link}%';

-- 2. Primary contacts: the only people who can add, change or switch off staff ---
alter table professors add is_primary_contact boolean not null default false;
comment on column professors.is_primary_contact is 'Manages the college''s staff profiles. Always an active admin';

-- Colleges that are already active: the admin who matches the first contact, or else the first admin.
update professors set is_primary_contact = true where id in (
  select distinct on (p.college_id) p.id from professors p join colleges c on c.id = p.college_id and c.status <> 'draft'
  left join lateral (select * from college_contacts where college_id = c.id order by created_at limit 1) k on true
  where p.role = 'admin' and p.is_active
  order by p.college_id, coalesce(p.phone = k.phone or lower(p.email) = lower(k.email) or lower(trim(p.name)) = lower(trim(k.name)), false) desc, p.created_at);

create or replace function professors_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
    -- One at a time per college, so two admins can't switch each other off together.
    perform 1 from colleges where id = new.college_id for update;
    if not exists (select 1 from professors where college_id = new.college_id and id <> new.id and role = 'admin' and is_active) then
      raise exception 'A college needs at least one active admin'; end if;
  end if;
  if not new.is_active then new.is_primary_contact := false; end if;
  if new.is_primary_contact and new.role <> 'admin' then raise exception 'A primary contact has to be an admin'; end if;
  if old.is_primary_contact and not new.is_primary_contact then
    perform 1 from colleges where id = new.college_id for update;
    if not exists (select 1 from professors where college_id = new.college_id and id <> new.id and is_primary_contact) then
      raise exception 'A college needs at least one primary contact. Choose another one first'; end if;
  end if;
  if not new.is_active or new.role <> old.role then delete from profile_sessions where professor_id = new.id; end if;
  return new;
end $$;

create function require_primary_contact() returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from professors where id = current_professor_id() and is_primary_contact) then
    raise exception 'Only a primary contact can do this' using errcode = '42501'; end if;
  return current_college_id();
end $$;

create or replace function session_context() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'college', jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status, 'code_prefix', c.code_prefix,
      'must_change_password', c.must_change_password, 'login_id', c.login_id, 'admission_year', c.admission_year,
      'follow_up_interval_days', c.follow_up_interval_days),
    'branding', jsonb_build_object('display_name', coalesce(nullif(b.college_display_name, ''), c.name),
      'tagline', b.header_tagline, 'theme', b.theme_preset, 'logo_path', b.logo_path),
    'profile', case when c.status = 'active' then
      (select jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'photo_path', p.photo_path,
      'is_primary_contact', p.is_primary_contact)
       from professors p where p.id = current_professor_id()) end)
  from colleges c join branding_properties b on b.college_id = c.id where c.auth_user_id = auth.uid() and session_is_live() $$;

create or replace function save_staff(p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_primary_contact(); old professors; pid uuid; pin text; r text := p_data->>'role';
begin
  if p_id is null then
    insert into professors (college_id, name, role, emp_id, phone, email, photo_path)
    values (cid, trim(p_data->>'name'), r, nullif(p_data->>'emp_id', ''), nullif(p_data->>'phone', ''),
      nullif(p_data->>'email', ''), nullif(p_data->>'photo_path', '')) returning id into pid;
    pin := issue_temporary_pin(pid);
  else
    select * into old from professors where id = p_id and college_id = cid for update;
    if not found then raise exception 'Staff member not found'; end if;
    update professors set name = trim(p_data->>'name'), role = r, emp_id = nullif(p_data->>'emp_id', ''),
      phone = nullif(p_data->>'phone', ''), email = nullif(p_data->>'email', ''),
      photo_path = coalesce(nullif(p_data->>'photo_path', ''), photo_path) where id = p_id;
    pid := p_id;
    if pin_length(old.role) <> pin_length(r) then pin := issue_temporary_pin(pid); end if;
  end if;
  return jsonb_build_object('id', pid, 'pin', pin);
end $$;

create or replace function set_staff_active(p_id uuid, p_active boolean, p_move_to uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_primary_contact(); pin text; moved int := 0; open_leads int;
begin
  if not exists (select 1 from professors where id = p_id and college_id = cid) then
    raise exception 'Staff member not found'; end if;
  if p_active then
    update professors set is_active = true where id = p_id;
    pin := issue_temporary_pin(p_id);
  else
    select count(*) into open_leads from leads
      where college_id = cid and assigned_to = p_id and closed_at is null and deleted_at is null;
    if open_leads > 0 then
      if p_move_to is null then raise exception 'Choose who takes over the % open leads first', open_leads; end if;
      moved := move_open_leads(p_id, p_move_to);
    end if;
    update professors set is_active = false where id = p_id;
  end if;
  return jsonb_build_object('pin', pin, 'moved', moved);
end $$;

-- Any admin can reset a PIN, but not a primary contact's, or they could open that profile themselves.
create or replace function reset_pin(p_professor uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin();
begin
  if not exists (select 1 from professors where id = p_professor and college_id = cid and is_active) then
    raise exception 'Staff member not found'; end if;
  if exists (select 1 from professors where id = p_professor and is_primary_contact)
    and not exists (select 1 from professors where id = current_professor_id() and is_primary_contact) then
    raise exception 'Only a primary contact can reset this PIN' using errcode = '42501'; end if;
  return issue_temporary_pin(p_professor);
end $$;

create function set_primary_contact(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_primary_contact();
begin
  update professors set is_primary_contact = p_on where id = p_id and college_id = cid and is_active and role = 'admin';
  if not found then raise exception 'Choose an active admin'; end if;
end $$;

-- For the control panel, when a college's primary contact has left.
create function platform_make_primary_contact(p_professor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update professors set is_primary_contact = true where id = p_professor and is_active and role = 'admin';
  if not found then raise exception 'Choose an active admin'; end if;
end $$;

create or replace function activate_college(p_college uuid, p_auth_user uuid, p_login_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c colleges; k college_contacts; pins jsonb; primary_id uuid;
begin
  select * into c from colleges where id = p_college and status = 'draft' for update;
  if not found then raise exception 'This college is already active'; end if;
  if c.code_prefix is null then raise exception 'Add the college code in step 1'; end if;
  select * into k from college_contacts where college_id = c.id order by created_at limit 1;
  if not found then raise exception 'Add at least one contact in step 1'; end if;
  if not exists (select 1 from college_courses where college_id = c.id) then raise exception 'Choose at least one course in step 2'; end if;

  -- The first contact manages the account, so they always get an admin profile. If they were also added
  -- as staff in step 4, that profile is used instead of making a second one.
  select p.id into primary_id from professors p where p.college_id = c.id
    and (p.phone = k.phone or lower(p.email) = lower(k.email) or lower(trim(p.name)) = lower(trim(k.name)))
    order by lower(trim(p.name)) = lower(trim(k.name)) desc, p.role = 'admin' desc, p.created_at limit 1;
  if primary_id is null then
    insert into professors (college_id, name, role, phone, email) values (c.id, k.name, 'admin', k.phone, k.email) returning id into primary_id;
  end if;
  update professors set role = 'admin', is_primary_contact = true where id = primary_id;

  insert into admission_statuses (college_id, name, category, sort_order) values
    (c.id, 'New', 'open', 1), (c.id, 'Contacted', 'open', 2), (c.id, 'Campus Visit Scheduled', 'open', 3), (c.id, 'Visited', 'open', 4),
    (c.id, 'Fee Discussed', 'open', 5), (c.id, 'Admitted', 'admitted', 6), (c.id, 'Lost', 'lost', 7);

  insert into message_templates (college_id, name, purpose, attach_brochure, attach_fees, body) values
    (c.id, 'Welcome', 'welcome', true, true, E'Hello {parent}, thank you for your interest in {college} for {student} ({course}).\n\nYour counselor is {counselor}, {counselor_phone}. Please call or message for any questions.'),
    (c.id, 'Campus visit', 'timed', false, false, E'Hello {parent}, this is {counselor} from {college}. Would you like to visit our campus with {student}? Tell me a day that suits you and I will arrange it.'),
    (c.id, 'About the college', 'timed', true, false, E'Hello {parent}, sharing our brochure again for {student}''s {course} admission.\n\nDo you have any questions about classes, hostel or transport? {counselor}, {counselor_phone}'),
    (c.id, 'Fee details', 'timed', false, true, E'Hello {parent}, here is the fee structure for {course} at {college}.\n\nI can explain it on a call whenever you are free. {counselor}, {counselor_phone}');
  insert into message_schedule_steps (college_id, day_offset, template_id)
  select c.id, v.d, t.id from (values (3, 'Campus visit'), (7, 'About the college'), (15, 'Fee details')) v(d, n)
  join message_templates t on t.college_id = c.id and t.name = v.n;

  update colleges set status = 'active', onboarding_step = 5, auth_user_id = p_auth_user, login_id = p_login_id,
    must_change_password = true where id = c.id;
  select jsonb_agg(jsonb_build_object('name', p.name, 'role', p.role, 'pin', issue_temporary_pin(p.id)) order by p.role, p.created_at)
    into pins from professors p where p.college_id = c.id;
  return pins;
end $$;


revoke execute on function require_primary_contact(), set_primary_contact(uuid, boolean), platform_make_primary_contact(uuid) from public, anon, authenticated;
grant execute on function require_primary_contact(), set_primary_contact(uuid, boolean) to authenticated;
grant execute on function platform_make_primary_contact(uuid) to service_role;
