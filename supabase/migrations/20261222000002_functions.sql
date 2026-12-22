-- Business rules, like ServiceNow business rules and script includes.

-- 1. Who is asking ---------------------------------------------------------
create function today_ist() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function ist_date(t timestamptz) returns date language sql immutable set search_path = '' as
$$ select (t at time zone 'Asia/Kolkata')::date $$;

-- True while this device's sign-in still exists. A device that was signed out from elsewhere
-- loses access at once, without waiting for its token to expire.
create function session_is_live() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions where id = (auth.jwt()->>'session_id')::uuid and user_id = auth.uid()) $$;

create function current_college_id() returns uuid language sql stable security definer set search_path = public as $$
  select id from colleges where auth_user_id = auth.uid() and status = 'active' and session_is_live() $$;

create function current_professor_id() returns uuid language sql stable security definer set search_path = public as $$
  select s.professor_id from profile_sessions s join professors p on p.id = s.professor_id
  where s.session_id = (auth.jwt()->>'session_id')::uuid
    and s.college_id = current_college_id() and p.is_active $$;

create function is_college_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from professors where id = current_professor_id() and role = 'admin') $$;

-- Everything a page needs to know about this device: college, branding and open profile.
create function session_context() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'college', jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status, 'code_prefix', c.code_prefix,
      'must_change_password', c.must_change_password, 'login_id', c.login_id, 'admission_year', c.admission_year,
      'follow_up_interval_days', c.follow_up_interval_days),
    'branding', jsonb_build_object('display_name', coalesce(nullif(b.college_display_name, ''), c.name),
      'tagline', b.header_tagline, 'theme', b.theme_preset, 'logo_path', b.logo_path),
    'profile', case when c.status = 'active' then
      (select jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'photo_path', p.photo_path)
       from professors p where p.id = current_professor_id()) end)
  from colleges c join branding_properties b on b.college_id = c.id where c.auth_user_id = auth.uid() and session_is_live() $$;

create function list_profiles() returns table (id uuid, name text, role text, photo_path text, is_locked boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.role, p.photo_path, k.locked_at is not null
  from professors p left join professor_pins k on k.professor_id = p.id
  where p.college_id = current_college_id() and p.is_active
  order by p.role = 'admin', p.role = 'receptionist', p.name $$;

-- 2. PINs ------------------------------------------------------------------
create function pin_length(p_role text) returns int language sql immutable set search_path = '' as
$$ select case when p_role = 'admin' then 6 else 4 end $$;

create function pin_is_weak(p_pin text) returns boolean language sql immutable set search_path = '' as
$$ select p_pin ~ '^(.)\1+$' or p_pin in ('1234','4321','123456','654321') $$;

-- Makes a temporary PIN, stores only its hash, and signs that person out everywhere. Internal.
create function issue_temporary_pin(p_professor uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare p professors; n int; pin text;
begin
  select * into strict p from professors where id = p_professor;
  n := pin_length(p.role);
  loop
    pin := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint) % (10 ^ n)::bigint)::text, n, '0');
    exit when not pin_is_weak(pin);
  end loop;
  insert into professor_pins (professor_id, college_id, pin_hash) values (p.id, p.college_id, crypt(pin, gen_salt('bf', 8)))
  on conflict (professor_id) do update set pin_hash = excluded.pin_hash, is_temporary = true,
    failed_attempts = 0, locked_at = null, updated_at = now();
  delete from profile_sessions where professor_id = p.id;
  return pin;
end $$;

-- Checks a PIN for a profile of the signed-in college. Five wrong tries lock it. Internal.
create function check_pin(p_professor uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k professor_pins; tries int;
begin
  if exists (select 1 from colleges where id = current_college_id() and must_change_password) then
    return jsonb_build_object('result', 'change_password'); end if;
  select pp.* into k from professor_pins pp join professors p on p.id = pp.professor_id
   where pp.professor_id = p_professor and pp.college_id = current_college_id() and p.is_active for update of pp;
  if not found then return jsonb_build_object('result', 'not_found'); end if;
  if k.locked_at is not null then return jsonb_build_object('result', 'locked'); end if;
  if k.pin_hash is distinct from crypt(coalesce(p_pin, ''), k.pin_hash) then
    tries := k.failed_attempts + 1;
    update professor_pins set failed_attempts = tries, locked_at = case when tries >= 5 then now() end
      where professor_id = p_professor;
    if tries >= 5 then return jsonb_build_object('result', 'locked'); end if;
    return jsonb_build_object('result', 'wrong_pin', 'tries_left', 5 - tries);
  end if;
  update professor_pins set failed_attempts = 0 where professor_id = p_professor;
  return jsonb_build_object('result', case when k.is_temporary then 'must_set_pin' else 'ok' end);
end $$;

create function start_profile(p_professor uuid) returns void
language sql security definer set search_path = public as $$
  insert into profile_sessions (session_id, college_id, professor_id)
  select (auth.jwt()->>'session_id')::uuid, college_id, id from professors where id = p_professor
  on conflict (session_id) do update
    set professor_id = excluded.professor_id, college_id = excluded.college_id, started_at = now() $$;

create function open_profile(p_professor uuid, p_pin text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb := check_pin(p_professor, p_pin);
begin
  if r->>'result' = 'ok' then perform start_profile(p_professor); end if;
  return r;
end $$;

-- First sign-in with a temporary PIN, and "Change PIN" later on.
create function set_own_pin(p_professor uuid, p_old_pin text, p_new_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb := check_pin(p_professor, p_old_pin); n int;
begin
  if r->>'result' not in ('ok', 'must_set_pin') then return r; end if;
  select pin_length(role) into n from professors where id = p_professor;
  if coalesce(p_new_pin, '') !~ ('^[0-9]{' || n || '}$') then return jsonb_build_object('result', 'bad_pin'); end if;
  if pin_is_weak(p_new_pin) then return jsonb_build_object('result', 'weak_pin'); end if;
  if p_new_pin = p_old_pin then return jsonb_build_object('result', 'same_pin'); end if;
  update professor_pins set pin_hash = crypt(p_new_pin, gen_salt('bf', 8)), is_temporary = false, updated_at = now()
    where professor_id = p_professor;
  perform start_profile(p_professor);
  return jsonb_build_object('result', 'ok');
end $$;

create function close_profile() returns void language sql security definer set search_path = public as $$
  delete from profile_sessions where session_id = (auth.jwt()->>'session_id')::uuid $$;

create function require_admin() returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if not is_college_admin() then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  return current_college_id();
end $$;

create function reset_pin(p_professor uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin();
begin
  if not exists (select 1 from professors where id = p_professor and college_id = cid and is_active) then
    raise exception 'Staff member not found'; end if;
  return issue_temporary_pin(p_professor);
end $$;

-- 3. Staff -----------------------------------------------------------------
-- Adds or edits a staff member. Returns a temporary PIN when one is needed.
create function save_staff(p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin(); old professors; pid uuid; pin text; r text := p_data->>'role';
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

-- Moves every open lead from one person to another: for leave, or before switching a profile off.
create function move_open_leads(p_from uuid, p_to uuid) returns int
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin(); n int;
begin
  if p_from = p_to or not exists (select 1 from professors where id = p_to and college_id = cid and is_active) then
    raise exception 'Choose an active staff member to take these leads'; end if;
  update leads set assigned_to = p_to
    where college_id = cid and assigned_to = p_from and closed_at is null and deleted_at is null;
  get diagnostics n = row_count; return n;
end $$;

create function set_staff_active(p_id uuid, p_active boolean, p_move_to uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin(); pin text; moved int := 0; open_leads int;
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

create function professors_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
    -- One at a time per college, so two admins can't switch each other off together.
    perform 1 from colleges where id = new.college_id for update;
    if not exists (select 1 from professors where college_id = new.college_id and id <> new.id and role = 'admin' and is_active) then
      raise exception 'A college needs at least one active admin'; end if;
  end if;
  if not new.is_active or new.role <> old.role then delete from profile_sessions where professor_id = new.id; end if;
  return new;
end $$;
create trigger professors_bu before update on professors for each row execute function professors_guard();

-- 4. Leads -----------------------------------------------------------------
-- During an import the counters are kept in the transaction and written back once at the end.
-- Updating the college's row for every lead made large imports time out, because every update has to
-- step over all the earlier ones. Returns null outside an import.
create function bulk_number(p_kind text) returns int language plpgsql security definer set search_path = '' as $$
declare n int := nullif(current_setting('admitflows.next_' || p_kind, true), '')::int;
begin
  if n is not null then perform set_config('admitflows.next_' || p_kind, (n + 1)::text, true); end if;
  return n;
end $$;

create function leads_before_insert() returns trigger language plpgsql security definer set search_path = public as $$
declare cat text; n int := bulk_number('lead');
begin
  if n is null then
    update colleges set next_lead_seq = next_lead_seq + 1 where id = new.college_id
      returning code_prefix || '-' || (next_lead_seq - 1), admission_year into new.lead_number, new.admission_year;
  else
    select code_prefix || '-' || n, admission_year into new.lead_number, new.admission_year from colleges where id = new.college_id;
  end if;
  -- An admin's Excel import may name the counselor who brought each lead. Everyone else enrolls as themselves.
  if auth.uid() is not null and not (new.import_id is not null and is_college_admin()) then
    new.enrolled_by := current_professor_id(); new.import_id := null; end if;
  if new.import_id is null then new.assigned_to := new.enrolled_by; end if;
  select category into cat from admission_statuses where id = new.status_id;
  if cat = 'lost' and coalesce(new.lost_reason, '') = '' then raise exception 'Give a reason when a lead is lost'; end if;
  new.closed_at := case when cat = 'open' then null else now() end;
  return new;
end $$;
create trigger leads_bi before insert on leads for each row execute function leads_before_insert();

create function follow_ups_before_write() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if tg_op = 'INSERT' then
    n := bulk_number('follow_up');
    if n is null then
      update colleges set next_follow_up_seq = next_follow_up_seq + 1 where id = new.college_id returning next_follow_up_seq - 1 into n; end if;
    new.follow_up_number := 'FU' || lpad(n::text, 7, '0');
  end if;
  if new.status = 'completed' and auth.uid() is not null then new.completed_at := now(); end if;
  new.updated_at := now();
  return new;
end $$;
create trigger follow_ups_bw before insert or update on follow_ups for each row execute function follow_ups_before_write();

-- Moves the pending follow-up to the next date, or creates one if there is none.
create function next_follow_up(p_lead uuid, p_due date default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update follow_ups f set due_on = coalesce(p_due, today_ist() + c.follow_up_interval_days)
  from colleges c where f.lead_id = p_lead and f.status = 'pending' and c.id = f.college_id;
  if found then return; end if;
  insert into follow_ups (college_id, follow_up_number, lead_id, type, due_on, assigned_to)
  select l.college_id, '', l.id, 'scheduled', coalesce(p_due, today_ist() + c.follow_up_interval_days), l.assigned_to
  from leads l join colleges c on c.id = l.college_id
  where l.id = p_lead and l.closed_at is null and l.deleted_at is null;
end $$;

create function add_welcome_message(p_lead uuid) returns void language sql security definer set search_path = public as $$
  insert into messages (college_id, lead_id, template_id, due_on)
  select l.college_id, l.id, t.id, today_ist()
  from leads l join students s on s.id = l.student_id
  join message_templates t on t.college_id = l.college_id and t.purpose = 'welcome' and t.is_active
  where l.id = p_lead and l.closed_at is null and l.deleted_at is null
    and s.whatsapp_consent_at is not null and s.whatsapp_opted_out_at is null
  on conflict do nothing $$;

create function leads_after_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.import_id is null then
    perform next_follow_up(new.id);
    perform add_welcome_message(new.id);
  else -- spread an import's first calls over the follow-up interval
    perform next_follow_up(new.id, today_ist() + 1 +
      (split_part(new.lead_number, '-', 2)::int % (select follow_up_interval_days from colleges where id = new.college_id)));
  end if;
  return new;
end $$;
create trigger leads_ai after insert on leads for each row execute function leads_after_insert();

create function follow_ups_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- A missed lead goes straight back on today's list. A completed one restarts the clock.
  perform next_follow_up(new.lead_id, case when new.status = 'missed' then today_ist() end);
  return new;
end $$;
create trigger follow_ups_done after insert or update of status on follow_ups for each row
  when (new.status in ('completed','missed')) execute function follow_ups_after();

create function leads_before_update() returns trigger language plpgsql security definer set search_path = public as $$
declare cat text;
begin
  if (new.college_id, new.lead_number, new.enrolled_by, new.import_id, new.created_at, new.student_id, new.admission_year)
     is distinct from
     (old.college_id, old.lead_number, old.enrolled_by, old.import_id, old.created_at, old.student_id, old.admission_year) then
    raise exception 'Lead number and enrolled by cannot change'; end if;
  if auth.uid() is not null and not is_college_admin() then
    if new.assigned_to <> old.assigned_to and new.assigned_to is distinct from current_professor_id() then
      raise exception 'Only an admin can assign a lead to someone else' using errcode = '42501'; end if;
    if new.deleted_at is distinct from old.deleted_at then
      raise exception 'Only an admin can delete a lead' using errcode = '42501'; end if;
  end if;
  if new.assigned_to <> old.assigned_to
     and not exists (select 1 from professors where id = new.assigned_to and is_active) then
    raise exception 'This staff member is no longer active'; end if;
  select category into cat from admission_statuses where id = new.status_id;
  if cat = 'lost' and coalesce(new.lost_reason, '') = '' then raise exception 'Give a reason when a lead is lost'; end if;
  if cat <> 'lost' then new.lost_reason := null; end if;
  new.closed_at := case when cat = 'open' then null
    when new.status_id = old.status_id then old.closed_at else now() end;
  new.updated_at := now();
  return new;
end $$;
create trigger leads_bu before update on leads for each row execute function leads_before_update();

create function leads_after_update() returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid := current_professor_id();
  was_open boolean := old.closed_at is null and old.deleted_at is null;
  is_open boolean := new.closed_at is null and new.deleted_at is null;
begin
  insert into lead_history (college_id, lead_id, field_name, old_value, new_value, old_id, new_id, changed_by)
  select new.college_id, new.id, f, o, n, oi, ni, who from (values
    ('assigned_to', (select name from professors where id = old.assigned_to), (select name from professors where id = new.assigned_to), old.assigned_to, new.assigned_to),
    ('status', (select name from admission_statuses where id = old.status_id), (select name from admission_statuses where id = new.status_id), old.status_id, new.status_id),
    ('is_high_priority', old.is_high_priority::text, new.is_high_priority::text, null::uuid, null::uuid),
    ('course', (select course_name from college_courses where id = old.course_id), (select course_name from college_courses where id = new.course_id), old.course_id, new.course_id),
    ('lost_reason', old.lost_reason, new.lost_reason, null, null),
    ('messages_paused', (old.messages_paused_at is not null)::text, (new.messages_paused_at is not null)::text, null, null),
    ('deleted', (old.deleted_at is not null)::text, (new.deleted_at is not null)::text, null, null)) v(f, o, n, oi, ni)
  where o is distinct from n or oi is distinct from ni;
  if new.assigned_to <> old.assigned_to then
    update follow_ups set assigned_to = new.assigned_to where lead_id = new.id and status = 'pending'; end if;
  if was_open and not is_open then
    update follow_ups set status = 'cancelled' where lead_id = new.id and status = 'pending';
    update messages set status = 'skipped' where lead_id = new.id and status = 'due';
  elsif is_open and not was_open then perform next_follow_up(new.id);
  end if;
  if new.messages_paused_at is not null and old.messages_paused_at is null then
    update messages set status = 'skipped' where lead_id = new.id and status = 'due' and schedule_step_id is not null; end if;
  return new;
end $$;
create trigger leads_au after update on leads for each row execute function leads_after_update();

-- 5. Consent and opt-out ---------------------------------------------------
create function students_before_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' or new.whatsapp_consent_at is distinct from old.whatsapp_consent_at then
      new.whatsapp_consent_by := case when new.whatsapp_consent_at is not null then current_professor_id() end;
      new.whatsapp_consent_at := case when new.whatsapp_consent_at is not null then now() end;
    else new.whatsapp_consent_by := old.whatsapp_consent_by; end if;
  end if;
  -- A parent who asked to stop stays stopped when a brother or sister is enrolled.
  if (tg_op = 'INSERT' or new.parent_phone <> old.parent_phone) and new.whatsapp_opted_out_at is null then
    select max(whatsapp_opted_out_at) into new.whatsapp_opted_out_at from students
      where college_id = new.college_id and parent_phone = new.parent_phone and id <> new.id; end if;
  return new;
end $$;
create trigger students_bw before insert or update on students for each row execute function students_before_write();

create function students_after_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.whatsapp_opted_out_at is null) <> (old.whatsapp_opted_out_at is null) and new.parent_phone = old.parent_phone then
    update students set whatsapp_opted_out_at = new.whatsapp_opted_out_at
      where college_id = new.college_id and parent_phone = new.parent_phone and id <> new.id
        and (whatsapp_opted_out_at is null) <> (new.whatsapp_opted_out_at is null);
  end if;
  if new.whatsapp_opted_out_at is not null or new.whatsapp_consent_at is null then
    update messages m set status = 'skipped' from leads l
      where l.id = m.lead_id and l.student_id = new.id and m.status = 'due';
  elsif old.whatsapp_consent_at is null then
    perform add_welcome_message(l.id) from leads l where l.student_id = new.id;
  end if;
  return new;
end $$;
create trigger students_au after update on students for each row
  when (old.whatsapp_opted_out_at is distinct from new.whatsapp_opted_out_at
     or old.whatsapp_consent_at is distinct from new.whatsapp_consent_at)
  execute function students_after_update();

create function messages_before_update() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'sent' and old.status <> 'sent' then new.sent_at := now(); end if;
  return new;
end $$;
create trigger messages_bu before update on messages for each row execute function messages_before_update();

create function touch_branding() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
create trigger branding_bu before update on branding_properties for each row execute function touch_branding();

-- 6. Actions used by the pages. These run as the signed-in staff member, so the
--    access rules in the next file still apply to every row they touch. --------
create function create_lead(p jsonb) returns jsonb language plpgsql set search_path = public as $$
declare cid uuid := current_college_id(); me uuid := current_professor_id(); sid uuid; st uuid; out jsonb;
begin
  if me is null then raise exception 'Open your profile first' using errcode = '42501'; end if;
  select id into st from admission_statuses where college_id = cid and category = 'open' and is_active order by sort_order limit 1;
  insert into students (college_id, full_name, student_phone, parent_name, parent_phone, address, city, tenth_board, school_name, whatsapp_consent_at)
  values (cid, p->>'full_name', p->>'student_phone', p->>'parent_name', p->>'parent_phone', p->>'address', p->>'city',
    p->>'tenth_board', p->>'school_name', case when (p->>'consent')::boolean then now() end) returning id into sid;
  insert into leads (college_id, lead_number, student_id, course_id, batch_id, status_id, enrolled_by, assigned_to, source,
    is_high_priority, first_note, admission_year)
  values (cid, '', sid, (p->>'course_id')::uuid, (p->>'batch_id')::uuid, st, me, me, p->>'source',
    coalesce((p->>'is_high_priority')::boolean, false), p->>'first_note', 0)
  returning jsonb_build_object('id', id, 'lead_number', lead_number) into out;
  return out;
end $$;

create function update_lead(p_lead uuid, p jsonb) returns void language plpgsql set search_path = public as $$
declare sid uuid; seen timestamptz;
begin
  select updated_at into seen from leads where id = p_lead and deleted_at is null for update;
  if not found then raise exception 'Lead not found'; end if;
  if seen <> (p->>'updated_at')::timestamptz then
    raise exception 'Someone else changed this lead while you had it open. Reload the page to see their changes, then make yours again.'; end if;
  update leads set course_id = (p->>'course_id')::uuid, batch_id = (p->>'batch_id')::uuid, status_id = (p->>'status_id')::uuid,
    source = p->>'source', is_high_priority = (p->>'is_high_priority')::boolean, lost_reason = p->>'lost_reason',
    messages_paused_at = case when (p->>'messages_paused')::boolean then coalesce(messages_paused_at, now()) end
  where id = p_lead returning student_id into sid;
  update students set full_name = p->>'full_name', student_phone = p->>'student_phone', parent_name = p->>'parent_name',
    parent_phone = p->>'parent_phone', address = p->>'address', city = p->>'city', tenth_board = p->>'tenth_board',
    school_name = p->>'school_name',
    whatsapp_consent_at = case when (p->>'consent')::boolean then coalesce(whatsapp_consent_at, now()) end,
    whatsapp_opted_out_at = case when (p->>'opted_out')::boolean then coalesce(whatsapp_opted_out_at, now()) end
  where id = sid;
end $$;

-- A note completes the scheduled follow-up when it is due today or overdue, or when it was
-- opened directly. Otherwise it is an unscheduled follow-up. Either way the clock restarts.
create function log_follow_up(p_lead uuid, p_notes text, p_channel text, p_follow_up uuid default null) returns jsonb
language plpgsql set search_path = public as $$
declare me uuid := current_professor_id(); f follow_ups; cid uuid;
begin
  select college_id into cid from leads where id = p_lead and deleted_at is null;
  if cid is null or me is null then raise exception 'Lead not found'; end if;
  if coalesce(trim(p_notes), '') = '' then raise exception 'Write what the parent said'; end if;
  update follow_ups set status = 'completed', completed_by = me, completed_at = now(), channel = p_channel, notes = trim(p_notes)
    where lead_id = p_lead and status = 'pending' and (id = p_follow_up or due_on <= today_ist()) returning * into f;
  if f.id is null then
    insert into follow_ups (college_id, follow_up_number, lead_id, type, status, due_on, assigned_to, completed_by, completed_at, channel, notes)
    values (cid, '', p_lead, 'unscheduled', 'completed', today_ist(), me, me, now(), p_channel, trim(p_notes)) returning * into f;
  end if;
  return jsonb_build_object('number', f.follow_up_number, 'type', f.type,
    'next_due', (select due_on from follow_ups where lead_id = p_lead and status = 'pending'));
end $$;

-- Runs past the row rules for speed, so it checks for an admin itself. The table links include the
-- college, so a row that names another college's course, status or person is refused.
create function import_leads(p_file_name text, p_rows jsonb, p_errors jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid uuid := require_admin(); me uuid := current_professor_id(); tid uuid; r jsonb; sid uuid; n int := 0;
begin
  if jsonb_array_length(p_rows) > 1000 then raise exception 'Import up to 1,000 rows at a time'; end if;
  insert into data_transfers (college_id, direction, done_by, file_name, row_count, skipped_count, row_errors)
  values (cid, 'import', me, p_file_name, jsonb_array_length(p_rows), jsonb_array_length(p_errors), p_errors) returning id into tid;
  perform set_config('admitflows.next_lead', next_lead_seq::text, true), set_config('admitflows.next_follow_up', next_follow_up_seq::text, true)
    from colleges where id = cid for update;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into students (college_id, full_name, student_phone, parent_name, parent_phone, address, city, tenth_board, school_name)
    values (cid, r->>'full_name', r->>'student_phone', r->>'parent_name', r->>'parent_phone', r->>'address', r->>'city',
      r->>'tenth_board', r->>'school_name') returning id into sid;
    insert into leads (college_id, lead_number, student_id, course_id, batch_id, status_id, enrolled_by, assigned_to, source,
      is_high_priority, first_note, lost_reason, admission_year, import_id)
    values (cid, '', sid, (r->>'course_id')::uuid, (r->>'batch_id')::uuid, (r->>'status_id')::uuid,
      coalesce((r->>'professor_id')::uuid, me), coalesce((r->>'professor_id')::uuid, me), r->>'source',
      coalesce((r->>'is_high_priority')::boolean, false), r->>'first_note', r->>'lost_reason', 0, tid);
    n := n + 1;
  end loop;
  update colleges set next_lead_seq = current_setting('admitflows.next_lead')::int,
    next_follow_up_seq = current_setting('admitflows.next_follow_up')::int where id = cid;
  perform set_config('admitflows.next_lead', '', true), set_config('admitflows.next_follow_up', '', true);
  return jsonb_build_object('imported', n);
end $$;

-- 7. Lists -----------------------------------------------------------------
create view lead_list with (security_invoker = true) as
select l.id, l.lead_number, l.admission_year, s.full_name as student, s.parent_name as parent, s.parent_phone, s.student_phone,
  c.course_name as course, b.batch_name as batch, l.source, st.name as status, st.category, l.status_id,
  p.name as assigned_to_name, l.assigned_to, e.name as enrolled_by_name, l.is_high_priority, l.lost_reason,
  s.tenth_board, s.school_name, s.address, s.city, l.first_note, s.whatsapp_consent_at, s.whatsapp_opted_out_at,
  f.due_on as next_follow_up, coalesce(to_char(f.due_on, 'DD Mon YYYY'), 'Closed') as next_follow_up_text,
  l.created_at, to_char(l.created_at at time zone 'Asia/Kolkata', 'DD Mon YYYY') as created_text, l.deleted_at
from leads l
join students s on s.id = l.student_id
join college_courses c on c.id = l.course_id
left join course_batches b on b.id = l.batch_id
join admission_statuses st on st.id = l.status_id
join professors p on p.id = l.assigned_to
join professors e on e.id = l.enrolled_by
left join follow_ups f on f.lead_id = l.id and f.status = 'pending';

create view follow_up_list with (security_invoker = true) as
select f.id, f.follow_up_number, f.lead_id, l.lead_number, l.admission_year, l.is_high_priority,
  s.full_name as student, s.parent_name as parent, s.parent_phone, f.type, f.assigned_to, p.name as assigned_to_name,
  case when f.status = 'pending' and f.due_on < today_ist() then 'overdue' else f.status end as action_status,
  case when f.status = 'pending' and f.due_on < today_ist() then 0 when f.status = 'pending' and f.due_on = today_ist() then 1
       when f.status = 'pending' then 2 else 3 end as queue,
  coalesce(f.notes, (select x.notes from follow_ups x where x.lead_id = f.lead_id and x.notes is not null
    order by x.completed_at desc limit 1), l.first_note) as notes,
  f.due_on, case when f.type = 'unscheduled' then 'Not scheduled' else to_char(f.due_on, 'DD Mon YYYY') end as due_text,
  f.updated_at, to_char(f.updated_at at time zone 'Asia/Kolkata', 'DD Mon, HH24:MI') as updated_text, f.completed_at
from follow_ups f
join leads l on l.id = f.lead_id and l.deleted_at is null
join students s on s.id = l.student_id
join professors p on p.id = f.assigned_to
where f.status <> 'cancelled';

-- 8. Dashboard and reports. All figures are for the college's current admission year. ---
create function dashboard_stats(p_from date, p_to date) returns jsonb language sql stable set search_path = public as $$
  with y as (select id, admission_year from colleges where id = current_college_id()),
  l as (select l.*, st.category from leads l join y on y.id = l.college_id and y.admission_year = l.admission_year
        join admission_statuses st on st.id = l.status_id where l.deleted_at is null),
  f as (select f.* from follow_ups f join l on l.id = f.lead_id where f.type = 'scheduled')
  select jsonb_build_object(
    'total', (select count(*) from l),
    'high', (select count(*) from l where is_high_priority),
    'admitted', (select count(*) from l where category = 'admitted'),
    'p_total', (select count(*) from l where ist_date(created_at) between p_from and p_to),
    'p_high', (select count(*) from l where is_high_priority and ist_date(created_at) between p_from and p_to),
    'p_admitted', (select count(*) from l where category = 'admitted' and ist_date(closed_at) between p_from and p_to),
    'fu_pending', (select count(*) from f where status = 'pending' and due_on <= today_ist()),
    'fu_overdue', (select count(*) from f where status = 'pending' and due_on < today_ist()),
    'fu_done', (select count(*) from f where status = 'completed' and ist_date(completed_at) = today_ist()),
    'messages_due', (select count(*) from messages m join l on l.id = m.lead_id where m.status = 'due')) $$;

create function follow_up_counts(p_professor uuid default null) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'pending', count(*) filter (where f.status = 'pending' and f.due_on <= today_ist() and (p_professor is null or f.assigned_to = p_professor)),
    'done', count(*) filter (where f.status = 'completed' and ist_date(f.completed_at) = today_ist() and (p_professor is null or f.completed_by = p_professor)))
  from follow_ups f join leads l on l.id = f.lead_id
  where f.type = 'scheduled' and l.deleted_at is null and f.college_id = current_college_id() $$;

create function leader_board() returns table (name text, total bigint, active bigint, converted bigint)
language sql stable set search_path = public as $$
  select p.name, count(l.id), count(l.id) filter (where st.category = 'open'), count(l.id) filter (where st.category = 'admitted')
  from professors p
  join colleges c on c.id = p.college_id
  left join leads l on l.enrolled_by = p.id and l.deleted_at is null and l.admission_year = c.admission_year
  left join admission_statuses st on st.id = l.status_id
  where p.college_id = current_college_id()
  group by p.id, p.name, p.role, p.is_active
  having count(l.id) > 0 or (p.is_active and p.role = 'counselor')
  order by 4 desc, 2 desc, 1 $$;

create function report_stats(p_from date default null, p_to date default null) returns jsonb
language sql stable set search_path = public as $$
  with y as (select id, admission_year from colleges where id = current_college_id()),
  bounds as (select coalesce(p_from, '2000-01-01'::date) as a, coalesce(p_to, '2100-01-01'::date) as z),
  alll as (select l.*, st.category, st.sort_order from leads l join y on y.id = l.college_id and y.admission_year = l.admission_year
        join admission_statuses st on st.id = l.status_id where l.deleted_at is null),
  l as (select alll.* from alll, bounds where ist_date(created_at) between a and z),
  fu as (select f.* from follow_ups f join alll on alll.id = f.lead_id),
  stages as (select id, name, sort_order from admission_statuses where college_id = (select id from y) and is_active and category <> 'lost'),
  reached as ( -- the furthest stage each lead got to, even if it was lost later
    select l.id, greatest(max(case when l.category <> 'lost' then l.sort_order end), max(s.sort_order)) as furthest
    from l left join lead_history h on h.lead_id = l.id and h.field_name = 'status'
    left join admission_statuses s on s.id in (h.old_id, h.new_id) and s.category <> 'lost' group by l.id)
  select jsonb_build_object(
    'total', (select count(*) from l),
    'admitted', (select count(*) from l where category = 'admitted'),
    'completed', (select count(*) from fu, bounds where status = 'completed' and ist_date(completed_at) between a and z),
    'missed', (select count(*) from fu, bounds where status = 'missed' and ist_date(updated_at) between a and z),
    'funnel', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'count',
        case when s.sort_order = (select min(sort_order) from stages) then (select count(*) from l)
             else (select count(*) from reached r where r.furthest >= s.sort_order) end) order by s.sort_order), '[]') from stages s),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'count', n, 'admitted', ad) order by n desc, source), '[]')
      from (select source, count(*) n, count(*) filter (where category = 'admitted') ad from l group by source) x),
    'activity', (select coalesce(jsonb_agg(to_jsonb(x) order by x.completed desc, x.name), '[]') from (
      select p.name,
        (select count(*) from l where l.enrolled_by = p.id) as enrolled,
        (select count(*) from fu, bounds where fu.completed_by = p.id and fu.status = 'completed' and ist_date(fu.completed_at) between a and z) as completed,
        (select count(*) from fu, bounds where fu.completed_by = p.id and fu.channel = 'call' and ist_date(fu.completed_at) between a and z) as calls,
        (select count(*) from fu, bounds where fu.assigned_to = p.id and fu.status = 'missed' and ist_date(fu.updated_at) between a and z) as missed,
        (select count(*) from fu where fu.assigned_to = p.id and fu.status = 'pending' and fu.due_on < today_ist()) as overdue,
        (select count(*) from messages m join alll on alll.id = m.lead_id, bounds where m.sent_by = p.id and m.status = 'sent' and ist_date(m.sent_at) between a and z) as messages
      from professors p where p.college_id = (select id from y) and p.is_active) x)) $$;

-- The 7 PM report. College admins can preview their own.
create function build_daily_report(p_college uuid, p_date date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d date := coalesce(p_date, today_ist());
begin
  if auth.uid() is not null and not (is_college_admin() and p_college = current_college_id()) then
    raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  return (
    with l as (select l.*, st.category from leads l join colleges c on c.id = l.college_id and c.admission_year = l.admission_year
        join admission_statuses st on st.id = l.status_id where l.college_id = p_college and l.deleted_at is null),
    fu as (select f.* from follow_ups f join l on l.id = f.lead_id)
    select jsonb_build_object('date', d,
      'college', (select coalesce(nullif(b.college_display_name, ''), c.name) from colleges c join branding_properties b on b.college_id = c.id where c.id = p_college),
      'new_leads', (select count(*) from l where ist_date(created_at) = d),
      'admitted', (select count(*) from l where category = 'admitted' and ist_date(closed_at) = d),
      'lost', (select count(*) from l where category = 'lost' and ist_date(closed_at) = d),
      'completed', (select count(*) from fu where status = 'completed' and ist_date(completed_at) = d),
      'pending', (select count(*) from fu where status = 'pending' and due_on <= d),
      'overdue', (select count(*) from fu where status = 'pending' and due_on < d),
      'season_leads', (select count(*) from l),
      'season_admitted', (select count(*) from l where category = 'admitted'),
      'target', (select target_admissions from colleges where id = p_college),
      'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'count', n) order by n desc, source), '[]')
        from (select source, count(*) n from l where ist_date(created_at) = d group by source) x),
      'staff', (select coalesce(jsonb_agg(to_jsonb(x) order by x.completed desc, x.new_leads desc, x.name), '[]') from (
        select p.name, (select count(*) from l where enrolled_by = p.id and ist_date(l.created_at) = d) as new_leads,
          (select count(*) from fu where completed_by = p.id and status = 'completed' and ist_date(completed_at) = d) as completed,
          (select count(*) from fu where assigned_to = p.id and status = 'pending' and due_on < d) as overdue
        from professors p where p.college_id = p_college and p.is_active) x)));
end $$;

-- 9. Nightly work ----------------------------------------------------------
create function mark_missed_follow_ups() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update follow_ups set status = 'missed' where id in (
    select f.id from follow_ups f join colleges c on c.id = f.college_id and c.status = 'active'
    where f.status = 'pending' and f.due_on < today_ist() - 3 for update of f skip locked);
  get diagnostics n = row_count;
  delete from profile_sessions s where not exists (select 1 from auth.sessions a where a.id = s.session_id);
  return n;
end $$;

-- Lists the timed messages due today. Looks back two days in case the job did not run.
create function create_due_messages() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with added as (
    insert into messages (college_id, lead_id, template_id, schedule_step_id, due_on)
    select distinct on (l.id) l.college_id, l.id, x.template_id, x.id, today_ist()
    from leads l
    join colleges c on c.id = l.college_id and c.status = 'active' and c.admission_year = l.admission_year
    join students s on s.id = l.student_id
    join message_schedule_steps x on x.college_id = l.college_id and x.is_active
      and today_ist() - ist_date(l.created_at) between x.day_offset and x.day_offset + 2
    join message_templates t on t.id = x.template_id and t.is_active
    where l.closed_at is null and l.deleted_at is null and l.messages_paused_at is null
      and s.whatsapp_consent_at is not null and s.whatsapp_opted_out_at is null
      and not exists (select 1 from messages m where m.lead_id = l.id and m.schedule_step_id = x.id)
    order by l.id, x.day_offset desc
    on conflict do nothing returning id, lead_id),
  replaced as ( -- never two timed messages waiting for one parent
    update messages m set status = 'skipped' from added a
    where m.lead_id = a.lead_id and m.status = 'due' and m.schedule_step_id is not null and m.id <> a.id)
  select count(*) into n from added;
  return n;
end $$;
