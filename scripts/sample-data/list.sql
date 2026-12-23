-- Shows the colleges in this database, so the right one can be chosen. Changes nothing.
select c.code_prefix as code, c.name, c.status, c.created_at::date as created,
  (select count(*) from leads l where l.college_id = c.id and l.deleted_at is null) as leads,
  (select string_agg(p.name || ' (' || p.role || case when p.is_active then '' else ', off' end || ')', ', ' order by p.created_at) from professors p where p.college_id = c.id) as staff,
  (select string_agg(course_name, ', ') from college_courses k where k.college_id = c.id and k.is_active) as courses
from colleges c order by c.created_at;
