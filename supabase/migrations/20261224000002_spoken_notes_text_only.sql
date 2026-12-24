-- The microphone now only writes the note. Staff fill in the status, dates and groups themselves,
-- so the functions that saved those together with a note go. A new lead's first note can be spoken
-- too, before the lead exists, so a recording is counted without a lead.
drop function save_call_note(uuid, text, text, jsonb, uuid);
drop function set_next_follow_up(uuid, date);
drop function claim_voice_note(uuid);
alter table voice_notes drop column lead_id;

create function claim_voice_note() returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := current_college_id(); me uuid := current_professor_id();
begin
  if cid is null or me is null then raise exception 'Choose your profile first'; end if;
  if (select count(*) from voice_notes where college_id = cid and created_at > now() - interval '1 day') >= 400 then
    raise exception 'Your college has used all its spoken notes for today. Please type the note.'; end if;
  insert into voice_notes (college_id, professor_id) values (cid, me);
end $$;
revoke execute on function claim_voice_note() from public, anon;
grant execute on function claim_voice_note() to authenticated, service_role;
