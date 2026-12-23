-- Adds 2 made-up counselors and 25 made-up leads to the college whose code is :code.
-- What the college already has stays as it is. Everything is added together or not at all.
--
-- The people and house numbers are invented. The areas and pincodes are real places in Hyderabad.
-- Phone numbers start with 00000, which no Indian mobile number does, and no parent has agreed to
-- WhatsApp messages, so nothing here can reach a real person.
select set_config('sample.code', :'code', true) \g /dev/null

create temp table people on commit drop as select * from (values
  -- student, parent, house and street, city or area, pincode, board, school, group, source, priority, status, days ago, first note, what was said later
  (1,'Sai Teja Yadav','Mahesh Yadav','H.No. 5-3-218/A, Vivekananda Nagar Colony','Kukatpally','500072','SSC','Sri Chaitanya Bharathi High School','MPC','Walk-in',true,'Fee Discussed',24,'Father came with the student. Wants JEE coaching along with Intermediate.','Shared the fee details. Father asked to pay in three parts.'),
  (2,'Harshitha Goud','Srinivas Goud','Plot 47, Road No. 3, Mathrusri Nagar','Miyapur','500049','SSC','Vignana Jyothi Model School','MPC','School Visit',false,'Visited',22,'Met during the school visit. Wants to become an engineer.','Visited with mother. Liked the physics lab.'),
  (3,'Mohammed Faizan','Abdul Kareem','H.No. 8-1-346, Surya Nagar Colony','Tolichowki','500008','SSC','Crescent Grammar High School','MEC','Referral',false,'Contacted',20,'Referred by a cousin who studied here.','Father will discuss at home and call back.'),
  (4,'Lahari Reddy','Venkat Reddy','Flat 302, Sai Krupa Residency, Bhagya Nagar Colony','Kukatpally','500072','CBSE','Greenfield Public School','MPC','Phone Enquiry',true,'Admitted',21,'Mother called about the Spark batch.','Paid the admission fee and submitted the documents.'),
  (5,'Karthik Chary','Ramesh Chary','H.No. 16-11-511/D, Shalivahana Nagar','Dilsukhnagar','500036','SSC','New Era Techno School','MPC','Newspaper',false,'Lost',19,'Saw the newspaper advertisement.','Took admission in another college near home.'),
  (6,'Ananya Sharma','Rajesh Sharma','Flat 104, Lakshmi Enclave, Czech Colony','Sanath Nagar','500018','ICSE','St. Marys Convent High School','MPC','Social Media',false,'Campus Visit Scheduled',18,'Asked on Instagram about hostel facilities.','Coming with both parents on Saturday at 11 AM.'),
  (7,'Naveen Kumar Naik','Balu Naik','H.No. 3-9-127, Mansoorabad Main Road','LB Nagar','500074','SSC','Zilla Parishad High School','MEC','School Visit',false,'Contacted',17,'Wants a commerce course and plans to prepare for bank exams.','Explained the MEC timetable. Asked about the bus route.'),
  (8,'Pranavi Rao','Madhusudhan Rao','Plot 112, Phase 2, Huda Colony','Chandanagar','500050','CBSE','Oakfield International School','MPC','Referral',true,'Visited',16,'Scored 9.6 GPA. Comparing us with two other colleges.','Met the maths lecturer. Asked about a merit scholarship.'),
  (9,'Vamshi Krishna Mudiraj','Anjaneyulu Mudiraj','H.No. 2-18-94, Balaji Hills Colony','Uppal','500039','SSC','Little Flower High School','MPC','Walk-in',false,'New',14,'Walked in after school. Took a brochure home.',null),
  (10,'Ayesha Sultana','Mohammed Ismail','H.No. 12-2-823/B, Santosh Nagar Colony','Mehdipatnam','500028','SSC','Al Madina Girls High School','MPC','Phone Enquiry',false,'Fee Discussed',15,'Father asked if there is a separate hostel for girls.','Hostel fee explained. Will confirm after the results.'),
  (11,'Rohith Varma','Satyanarayana Varma','Flat 501, Sri Sai Towers, Nizampet Road','Nizampet','500090','CBSE','Silver Oaks Model School','MPC','Social Media',false,'Admitted',20,'Interested in the Topper batch.','Seat confirmed in MPC. Original certificates received.'),
  (12,'Sravani Devi','Narasimha Chary','H.No. 1-7-139, Bhavani Nagar','Kushaiguda','500062','SSC','Pragathi Vidyalayam','MEC','School Visit',false,'Contacted',12,'Interested in economics. Prefers MEC.','Mother will speak to the class teacher first.'),
  (13,'Abhinav Patel','Dinesh Patel','H.No. 4-3-55, Pan Bazar Lane','Secunderabad','500003','ICSE','St. Josephs Boys School','MEC','Referral',false,'Campus Visit Scheduled',11,'Family business. Wants to do CA after Intermediate.','Visit fixed for Friday evening after 5 PM.'),
  (14,'Bhavana Reddy','Sudhakar Reddy','Plot 23, Ragavendra Nagar, Nagole Road','Nagole','500068','SSC','Gautami Techno School','MPC','Walk-in',true,'Fee Discussed',10,'Came with uncle. Very keen on JEE coaching.','Asked for a discount because two sisters may join.'),
  (15,'Shiva Prasad','Yadagiri Goud','H.No. 6-1-289, Venkateshwara Colony','Saroornagar','500035','SSC','Vikas High School','MPC','Newspaper',false,'New',7,'Called from the newspaper number. Asked for the fee structure.',null),
  (16,'Meghana Kulkarni','Prakash Kulkarni','Flat 206, Aditya Heights, Street No. 8','Habsiguda','500007','CBSE','Johnson Public School','MPC','Social Media',false,'Contacted',9,'Moving from Pune in May. Needs hostel for one year.','Shared hostel photos. Father will visit next month.'),
  (17,'Imran Pasha','Syed Pasha','H.No. 17-1-382/S, Champapet Road','Santosh Nagar','500059','SSC','Noble Grammar High School','MEC','Phone Enquiry',false,'New',5,'Asked about MEC timings and attendance rules.',null),
  (18,'Divya Jyothi','Lingam Goud','H.No. 11-13-641, Red Tank Road, NGOs Colony','Vanasthalipuram','500070','SSC','Shanthi Niketan High School','MPC','Referral',false,'Lost',13,'Neighbour studies here. Wants a government college too.','Got a seat in a residential government college.'),
  (19,'Tejaswini Nair','Suresh Nair','Flat 407, Green Valley Apartments, Raghavendra Colony','Kondapur','500084','CBSE','Meridian Hill School','MEC','Social Media',true,'Visited',8,'Mother works nearby and wants a college on her route.','Attended a demo class. Very positive.'),
  (20,'Ganesh Rathod','Shankar Rathod','H.No. 2-4-76, Temple Alwal','Alwal','500010','SSC','Sri Saraswathi High School','MPC','School Visit',false,'New',4,'Good in maths. Father drives a school bus.',null),
  (21,'Keerthana Iyer','Ramakrishnan Iyer','H.No. 12-13-430, Street No. 1','Tarnaka','500017','CBSE','Kendriya Vidya Mandir','MPC','Walk-in',false,'Contacted',6,'Undecided between MPC and MEC.','Gave her both timetables. Will decide after Sunday.'),
  (22,'Uday Kiran','Mallesh Mudiraj','Plot 88, Suchitra Junction, Spring Fields Colony','Kompally','500100','SSC','Bharathi Vidya Niketan','MPC','Walk-in',false,'New',2,'Asked if evening doubt classes are available.',null),
  (23,'Zoya Fatima','Mirza Baig','H.No. 9-4-86/12, Salar Jung Colony','Tolichowki','500008','ICSE','Iqra International School','MPC','Referral',false,'New',1,'Friend of a first-year student. Wants a girls-only bus.',null),
  (24,'Nithin Reddy','Prabhakar Reddy','Flat 103, Sri Nilayam, Vijaya Nagar Colony','Attapur','500048','SSC','Sadhana Techno School','MPC','Phone Enquiry',true,'New',1,'Expecting 9.8 GPA. Asked about merit fee waiver.',null),
  (25,'Swapna Kumari','Raju Kumar','H.No. 7-2-1735, Shyamala Kunta','Sanath Nagar','500018','SSC','Zilla Parishad Girls High School','MEC','School Visit',false,'New',0,'Met at the school career day. First in the family to study Intermediate.',null)
) v(n, student, parent, street, area, pin, board, school, grp, source, priority, status, age, first_note, later);

do $$
declare c colleges; staff uuid[] := '{}'; s record; x record; v_course uuid; v_batch uuid; v_first uuid; v_target uuid; sid uuid; lid uuid; who uuid; t date := today_ist(); at timestamptz;
begin
  select * into c from colleges where code_prefix = upper(current_setting('sample.code')) and status = 'active';
  if not found then raise exception 'There is no active college with the code %', current_setting('sample.code'); end if;
  if exists (select 1 from students where college_id = c.id and parent_phone = '+910000020001') then
    raise exception 'This college already has the sample data'; end if;

  -- They get a PIN that nobody knows. The primary contact presses "Reset PIN" to get a real temporary one.
  for s in select * from (values ('Srikanth Reddy', 'EMP-102', '+910000010002', 'srikanth.reddy@college.example'), ('Madhavi Rao', 'EMP-103', '+910000010003', 'madhavi.rao@college.example')) v(name, emp, phone, email) loop
    insert into professors (college_id, name, role, emp_id, phone, email) values (c.id, s.name, 'counselor', s.emp, s.phone, s.email) returning id into who;
    perform issue_temporary_pin(who);
    staff := staff || who;
  end loop;

  select id into v_first from admission_statuses where college_id = c.id and category = 'open' and is_active order by sort_order limit 1;
  for x in select * from people order by age desc, n loop
    who := staff[1 + x.n % 2];
    at := least(now(), (t - x.age + time '10:00' + make_interval(mins => x.n * 17)) at time zone 'Asia/Kolkata');
    -- The student's group if the college offers it, otherwise one that it does.
    select id into v_course from college_courses where college_id = c.id and is_active order by course_name = x.grp desc, md5(id::text || x.n) limit 1;
    if v_course is null then raise exception 'This college has no courses'; end if;
    select id into v_batch from course_batches where course_id = v_course and is_active order by md5(id::text || x.n) limit 1;
    insert into students (college_id, full_name, parent_name, parent_phone, student_phone, address, city, tenth_board, school_name, created_at)
    values (c.id, x.student, x.parent, '+91' || lpad((20000 + x.n)::text, 10, '0'), case when x.n % 3 = 0 then '+91' || lpad((30000 + x.n)::text, 10, '0') end,
      x.street || ', ' || x.area || ' - ' || x.pin, 'Hyderabad', x.board, x.school, at) returning id into sid;
    insert into leads (college_id, lead_number, student_id, course_id, batch_id, status_id, enrolled_by, assigned_to, source, is_high_priority, first_note, admission_year, created_at)
    values (c.id, '', sid, v_course, v_batch, v_first, who, who, x.source, x.priority, x.first_note, c.admission_year, at) returning id into lid;

    if x.later is not null then
      update follow_ups set status = 'completed', due_on = t - greatest(x.age - 3, 0), completed_by = who, notes = x.later,
        completed_at = at + interval '3 days', channel = (array['call','whatsapp','in_person'])[1 + x.n % 3] where lead_id = lid and status = 'pending';
    end if;
    -- A mix of overdue, due today and coming up.
    update follow_ups set due_on = t + (array[0,1,-1,2,0,3])[1 + x.n % 6] where lead_id = lid and status = 'pending';
    select id into v_target from admission_statuses where college_id = c.id and name = x.status and is_active;
    if v_target is not null and v_target <> v_first then
      update leads set status_id = v_target, lost_reason = case when x.status = 'Lost' then 'Joined another college' end where id = lid;
    end if;
    update lead_history set changed_by = who, changed_at = at + interval '3 days' where lead_id = lid;
  end loop;

  -- The closing date normally becomes "now". Move it back to when the story says it happened.
  alter table leads disable trigger user;
  update leads l set closed_at = l.created_at + interval '3 days', updated_at = l.created_at + interval '3 days' from students p
    where p.id = l.student_id and l.college_id = c.id and p.parent_phone between '+910000020001' and '+910000020025' and l.closed_at is not null;
  alter table leads enable trigger user;
end $$;

-- What was added
select l.lead_number, s.full_name, s.parent_name, k.course_name, st.name as status, p.name as counselor,
  (select min(due_on) from follow_ups f where f.lead_id = l.id and f.status = 'pending') as next_call
from leads l join students s on s.id = l.student_id join colleges c on c.id = l.college_id join college_courses k on k.id = l.course_id
join admission_statuses st on st.id = l.status_id join professors p on p.id = l.assigned_to
where c.code_prefix = upper(:'code') and s.parent_phone between '+910000020001' and '+910000020025' order by l.created_at;
select (select count(*) from leads where college_id = c.id) as all_leads, (select count(*) from professors where college_id = c.id) as all_staff,
  (select count(*) from messages m join leads l on l.id = m.lead_id join students s on s.id = l.student_id where l.college_id = c.id and s.parent_phone between '+910000020001' and '+910000020025') as messages_for_sample_parents
from colleges c where c.code_prefix = upper(:'code');
