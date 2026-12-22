-- AdmitFlows tables. `leads` is the hub, like ServiceNow's task table.
-- Every college-owned table carries college_id, and foreign keys include it,
-- so a record can never point at another college's data.

create extension if not exists pgcrypto with schema extensions;

-- 1. Company level ---------------------------------------------------------
create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table colleges (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id),
  name text not null check (length(trim(name)) > 0),
  code_prefix text unique check (code_prefix ~ '^[A-Z]{2,6}$'),
  next_lead_seq int not null default 1001,
  next_follow_up_seq int not null default 1,
  login_id text unique,
  must_change_password boolean not null default true,
  address text, phone text, email text,
  expected_leads int, target_admissions int, college_strength int, total_staff int,
  has_hostel boolean not null default false,
  has_transport boolean not null default false,
  maps_url text,
  follow_up_interval_days int not null default 3 check (follow_up_interval_days between 1 and 60),
  admission_year int not null default (extract(year from now() at time zone 'Asia/Kolkata' + interval '4 months'))::int
    check (admission_year between 2020 and 2100),
  status text not null default 'draft' check (status in ('draft','active','suspended')),
  onboarding_step int not null default 1 check (onboarding_step between 1 and 5),
  created_at timestamptz not null default now(),
  check (status = 'draft' or (code_prefix is not null and login_id is not null and auth_user_id is not null))
);
comment on column colleges.must_change_password is 'True until the college replaces the password it was given';
comment on column colleges.admission_year is 'Season that new leads belong to. From September onwards a new college starts on next year''s season';

create table college_contacts (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null, designation text, phone text, email text,
  receives_daily_report boolean not null default false,
  created_at timestamptz not null default now(),
  unique (college_id, id)
);

create table college_courses (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  course_name text not null check (length(trim(course_name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (college_id, id), unique (college_id, course_name)
);

create table course_batches (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  course_id uuid not null,
  batch_name text not null check (length(trim(batch_name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (college_id, course_id, id), unique (course_id, batch_name),
  foreign key (college_id, course_id) references college_courses (college_id, id) on delete cascade
);

create table branding_properties (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null unique references colleges(id) on delete cascade,
  college_display_name text, header_tagline text,
  theme_preset text not null default 'blue' check (theme_preset in ('red','blue','purple')),
  logo_path text, brochure_path text, fee_structure_path text, website_url text,
  about_text text, achievements_text text,
  link_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  updated_at timestamptz not null default now()
);
comment on column branding_properties.link_code is 'Used in the brochure and fee links sent to parents, so the link survives when the PDF is replaced';

-- 2. Staff -----------------------------------------------------------------
create table professors (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('admin','counselor','receptionist')),
  emp_id text, phone text, email text, photo_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (college_id, id)
);

create table professor_pins (
  professor_id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  pin_hash text not null,
  is_temporary boolean not null default true,
  failed_attempts int not null default 0,
  locked_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (college_id, professor_id) references professors (college_id, id) on delete cascade
);
comment on table professor_pins is 'Kept apart from staff so that no college login can read it';

create table profile_sessions (
  session_id uuid primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  professor_id uuid not null,
  started_at timestamptz not null default now(),
  foreign key (college_id, professor_id) references professors (college_id, id) on delete cascade
);
comment on table profile_sessions is 'Which staff profile is open on which device. session_id is the device''s Supabase sign-in';
create index on profile_sessions (college_id, professor_id);

-- 3. Leads -----------------------------------------------------------------
create table students (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  student_phone text check (student_phone ~ '^\+[0-9]{8,15}$'),
  parent_name text not null check (length(trim(parent_name)) > 0),
  parent_phone text not null check (parent_phone ~ '^\+[0-9]{8,15}$'),
  address text, city text, tenth_board text, school_name text,
  whatsapp_consent_at timestamptz,
  whatsapp_consent_by uuid,
  whatsapp_opted_out_at timestamptz,
  created_at timestamptz not null default now(),
  unique (college_id, id),
  foreign key (college_id, whatsapp_consent_by) references professors (college_id, id)
);
create index on students (college_id, parent_phone);

create table admission_statuses (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null default 'open' check (category in ('open','admitted','lost')),
  sort_order int not null,
  is_active boolean not null default true,
  unique (college_id, id), unique (college_id, name)
);
comment on column admission_statuses.category is 'Rules use this and not the name, so colleges can rename statuses safely';

create table data_transfers (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  direction text not null check (direction in ('import','export')),
  done_by uuid not null,
  file_name text not null,
  row_count int not null default 0,
  skipped_count int not null default 0,
  row_errors jsonb,
  created_at timestamptz not null default now(),
  unique (college_id, id),
  foreign key (college_id, done_by) references professors (college_id, id)
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  lead_number text not null,
  student_id uuid not null,
  course_id uuid not null,
  batch_id uuid,
  status_id uuid not null,
  enrolled_by uuid not null,
  assigned_to uuid not null,
  source text not null,
  is_high_priority boolean not null default false,
  first_note text,
  lost_reason text,
  admission_year int not null,
  import_id uuid,
  messages_paused_at timestamptz,
  closed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, id), unique (college_id, lead_number),
  foreign key (college_id, student_id) references students (college_id, id),
  foreign key (college_id, course_id) references college_courses (college_id, id),
  foreign key (college_id, course_id, batch_id) references course_batches (college_id, course_id, id),
  foreign key (college_id, status_id) references admission_statuses (college_id, id),
  foreign key (college_id, enrolled_by) references professors (college_id, id),
  foreign key (college_id, assigned_to) references professors (college_id, id),
  foreign key (college_id, import_id) references data_transfers (college_id, id)
);
comment on column leads.enrolled_by is 'Who brought the lead. Never changes. Used by the leader board';
comment on column leads.assigned_to is 'Who follows up now';
create index on leads (college_id, admission_year, created_at desc);
create index on leads (college_id, assigned_to);
create index on leads (college_id, status_id);
create index on leads (college_id, student_id);

create table follow_ups (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  follow_up_number text not null,
  lead_id uuid not null,
  type text not null check (type in ('scheduled','unscheduled')),
  status text not null default 'pending' check (status in ('pending','completed','missed','cancelled')),
  due_on date not null,
  assigned_to uuid not null,
  completed_by uuid,
  completed_at timestamptz,
  channel text check (channel in ('call','whatsapp','in_person')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, id), unique (college_id, follow_up_number),
  check (status <> 'completed' or (completed_by is not null and completed_at is not null)),
  foreign key (college_id, lead_id) references leads (college_id, id) on delete cascade,
  foreign key (college_id, assigned_to) references professors (college_id, id),
  foreign key (college_id, completed_by) references professors (college_id, id)
);
create unique index one_pending_follow_up on follow_ups (lead_id) where status = 'pending';
create index on follow_ups (college_id, status, due_on);
create index on follow_ups (lead_id, created_at desc);

create table lead_history (
  id bigint generated always as identity primary key,
  college_id uuid not null references colleges(id) on delete cascade,
  lead_id uuid not null,
  field_name text not null,
  old_value text, new_value text,
  old_id uuid, new_id uuid,
  changed_by uuid,
  changed_at timestamptz not null default now(),
  foreign key (college_id, lead_id) references leads (college_id, id) on delete cascade,
  foreign key (college_id, changed_by) references professors (college_id, id)
);
create index on lead_history (lead_id, changed_at desc);

-- 4. WhatsApp (tap-to-send) ------------------------------------------------
create table message_templates (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  purpose text not null check (purpose in ('welcome','timed')),
  language text not null default 'en',
  body text not null check (length(trim(body)) > 0 and length(body) <= 1500),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (college_id, id), unique (college_id, name, language)
);
create unique index one_welcome_message on message_templates (college_id) where purpose = 'welcome';

create table message_schedule_steps (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  day_offset int not null check (day_offset between 1 and 365),
  template_id uuid not null,
  is_active boolean not null default true,
  unique (college_id, id), unique (college_id, day_offset),
  foreign key (college_id, template_id) references message_templates (college_id, id)
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  lead_id uuid not null,
  template_id uuid not null,
  schedule_step_id uuid,
  due_on date not null,
  status text not null default 'due' check (status in ('due','sent','skipped')),
  phone text,
  body text,
  sent_by uuid,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (lead_id, schedule_step_id),
  check (status <> 'sent' or (sent_by is not null and sent_at is not null)),
  foreign key (college_id, lead_id) references leads (college_id, id) on delete cascade,
  foreign key (college_id, template_id) references message_templates (college_id, id),
  foreign key (college_id, schedule_step_id) references message_schedule_steps (college_id, id),
  foreign key (college_id, sent_by) references professors (college_id, id)
);
create index on messages (college_id, due_on) where status = 'due';
create index on messages (lead_id, created_at);
create unique index one_welcome_per_lead on messages (lead_id) where schedule_step_id is null;

-- 5. 7 PM report log -------------------------------------------------------
create table daily_reports (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  report_date date not null,
  status text not null default 'sending' check (status in ('sending','sent','failed','no_recipients')),
  recipients text[] not null default '{}',
  error text,
  updated_at timestamptz not null default now(),
  unique (college_id, report_date)
);
comment on table daily_reports is 'One row per college per day, so the report is never emailed twice';
