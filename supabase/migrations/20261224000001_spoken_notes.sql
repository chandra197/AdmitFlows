-- Spoken follow-up notes. The recording and the text it becomes are never kept here:
-- only the note the staff member checked and saved, in follow_ups as before.

-- 1. A count of recordings, so one college can't run up the bill of the speech service ---
create table voice_notes (
  id bigint generated always as identity primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  lead_id uuid not null,
  professor_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (college_id, lead_id) references leads (college_id, id) on delete cascade,
  foreign key (college_id, professor_id) references professors (college_id, id)
);
comment on table voice_notes is 'One row per recording turned into text. Holds no sound and no text';
create index on voice_notes (college_id, created_at desc);
alter table voice_notes enable row level security; -- No policy, so no college login can read it.
revoke all on voice_notes from public, anon, authenticated;
grant all on voice_notes to service_role;

create function claim_voice_note(p_lead uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := current_college_id(); me uuid := current_professor_id();
begin
  if cid is null or me is null or not exists (select 1 from leads where id = p_lead and college_id = cid and deleted_at is null) then
    raise exception 'Lead not found'; end if;
  if (select count(*) from voice_notes where college_id = cid and created_at > now() - interval '1 day') >= 400 then
    raise exception 'Your college has used all its spoken notes for today. Please type the note.'; end if;
  insert into voice_notes (college_id, lead_id, professor_id) values (cid, p_lead, me);
end $$;

-- 2. Saves a checked note, the next date and the lead's changes together, or nothing at all ---
create function set_next_follow_up(p_lead uuid, p_due date) returns void language plpgsql security definer set search_path = public as $$
begin
  if current_professor_id() is null or not exists (select 1 from leads where id = p_lead and college_id = current_college_id() and deleted_at is null) then
    raise exception 'Lead not found'; end if;
  if p_due < today_ist() or p_due > today_ist() + 365 then raise exception 'Choose a next follow-up date from today up to a year ahead'; end if;
  -- Only together with a note: a date can't be pushed back without one. now() is the same throughout one save.
  if not exists (select 1 from follow_ups where lead_id = p_lead and completed_by = current_professor_id() and completed_at = now()) then
    raise exception 'Add a note to change the next follow-up date'; end if;
  -- A closed lead has no pending follow-up, and gets none here.
  update follow_ups set due_on = p_due where lead_id = p_lead and status = 'pending';
end $$;

-- p holds only what should change: next_due, status_id, lost_reason, course_id, batch_id, is_high_priority, school_name, city.
create function save_call_note(p_lead uuid, p_notes text, p_channel text, p jsonb, p_follow_up uuid default null) returns jsonb
language plpgsql set search_path = public as $$
declare out jsonb;
begin
  out := log_follow_up(p_lead, p_notes, p_channel, p_follow_up);
  if p ?| array['status_id', 'course_id', 'batch_id', 'is_high_priority'] then
    update leads set
      status_id = coalesce((p->>'status_id')::uuid, status_id),
      lost_reason = case when p ? 'status_id' then p->>'lost_reason' else lost_reason end,
      course_id = coalesce((p->>'course_id')::uuid, course_id),
      -- A batch belongs to a group, so a new group clears the old batch.
      batch_id = case when p ? 'batch_id' then (p->>'batch_id')::uuid
        when (p->>'course_id')::uuid is distinct from course_id and p ? 'course_id' then null else batch_id end,
      is_high_priority = coalesce((p->>'is_high_priority')::boolean, is_high_priority)
    where id = p_lead;
  end if;
  if p ?| array['school_name', 'city'] then
    update students set school_name = coalesce(p->>'school_name', school_name), city = coalesce(p->>'city', city)
    where id = (select student_id from leads where id = p_lead);
    -- Anyone with the lead open is told that it changed.
    update leads set source = source where id = p_lead;
  end if;
  if p->>'next_due' is not null then perform set_next_follow_up(p_lead, (p->>'next_due')::date); end if;
  return out || jsonb_build_object('next_due', (select due_on from follow_ups where lead_id = p_lead and status = 'pending'));
end $$;

revoke execute on function claim_voice_note(uuid), set_next_follow_up(uuid, date), save_call_note(uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function claim_voice_note(uuid), set_next_follow_up(uuid, date), save_call_note(uuid, text, text, jsonb, uuid) to authenticated, service_role;
