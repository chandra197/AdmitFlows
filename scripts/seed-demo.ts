/** Fills a local database with a made-up college to look around in: npm run seed -- [purple|red|blue] */
import { addDays } from "../src/lib/format";
import { as, createCollege, type Db, enroll, letters, pool, service, today } from "../tests/support";

const students = ["Ravi Teja", "Sneha Reddy", "Arjun Rao", "Pooja Kumari", "Vamsi Krishna", "Meghana Sharma", "Karthik Goud", "Ananya Patel", "Rohit Yadav", "Divya Sri", "Nikhil Chary", "Harika Devi", "Sai Charan", "Lakshmi Priya", "Manoj Kumar", "Bhavya Rani", "Tarun Naik", "Keerthi Reddy", "Akhil Varma", "Swathi Rao", "Imran Khan", "Ayesha Begum", "Joseph Paul", "Mary Grace"];
const schools = ["Sample High School, Kukatpally", "Model School, Miyapur", "Example Public School, Uppal", "Demo Vidyalaya, Dilsukhnagar"];
const sources = ["Walk-in", "School Visit", "Referral", "Social Media", "Phone Enquiry", "Newspaper"];
const notes = ["Father wants to compare fees with another college. Call after 6 PM.", "Interested in the hostel. Asked for a campus visit on Saturday.", "Mother asked about the bus route from Miyapur.", "Waiting for the 10th results before deciding.", "Asked for a scholarship. Principal to confirm.", "Will visit with the student this week."];

export async function seedDemo({ theme = "purple" as "purple" | "red" | "blue", code = letters().slice(0, 4), name = "Sample Junior College", leads = 48 } = {}) {
  const c = await createCollege({ name, code, theme, tagline: "Learning today, leading tomorrow", staff: [
    { name: "Anil Varma", role: "admin", phone: "+919000010001" }, { name: "Kavitha Rao", role: "counselor", phone: "+919000010002" }, { name: "Suresh Babu", role: "counselor", phone: "+919000010003" },
    { name: "Nazia Fatima", role: "counselor", phone: "+919000010004" }, { name: "Padma Latha", role: "receptionist", phone: "+919000010005" }] });
  const names = ["Kavitha", "Suresh", "Nazia"], staff: Db[] = await Promise.all(names.map((n) => as(c, n))), t = await today();
  const stages = ["New", "New", "Contacted", "Contacted", "Campus Visit Scheduled", "Visited", "Fee Discussed", "Admitted", "Admitted", "Lost"];
  for (let i = 0; i < leads; i++) {
    const db = staff[i % 5 % 3], age = Math.max(0, Math.floor((leads - i) * 0.75) - 1);
    const lead = await enroll(db, c, { full_name: students[i % students.length], parent_name: `${["Srinivas", "Lakshmi", "Ramesh", "Fatima", "Venkat"][i % 5]} ${students[i % students.length].split(" ")[1]}`, course_id: i % 3 ? c.courses.MPC : c.courses.BiPC, source: sources[i * 7 % 11 % 6],
      is_high_priority: i % 6 === 0, school_name: schools[i % 4], city: "Hyderabad", tenth_board: i % 3 ? "SSC" : "CBSE", first_note: notes[i % 6], consent: i % 4 !== 3 });
    const stage = age < 2 ? "New" : stages[(i * 7 + Math.floor(i / 5)) % 10];
    if (age > 2) await db.rpc("log_follow_up", { p_lead: lead.id, p_notes: notes[(i + 2) % 6], p_channel: ["call", "call", "whatsapp", "in_person"][i % 4] });
    if (stage !== "New") { const { error } = await db.from("leads").update({ status_id: c.statuses[stage], ...(stage === "Lost" && { lost_reason: "Joined another college" }) }).eq("id", lead.id); if (error) throw new Error(error.message); }
    // Move the story back in time. Triggers would stamp today's date.
    const client = await pool.connect();
    try {
      await client.query("begin; set local session_replication_role = replica");
      const back = `make_interval(days => ${age}, hours => ${i % 5})`, done = Math.max(0, age - 3), closed = Math.max(0, age - 6);
      await client.query(`update leads set created_at = now() - ${back}, updated_at = now() - make_interval(days => ${done}), closed_at = case when closed_at is not null then now() - make_interval(days => ${closed}) end where id = $1`, [lead.id]);
      await client.query(`update follow_ups set due_on = $2::date, completed_at = now() - make_interval(days => ${done}), updated_at = now() - make_interval(days => ${done}) where lead_id = $1 and status = 'completed'`, [lead.id, addDays(t, -done)]);
      await client.query("update follow_ups set due_on = $2::date where lead_id = $1 and status = 'pending'", [lead.id, addDays(t, [-2, 0, 0, 1, 2, 3, -1][i % 7])]);
      await client.query(`update lead_history set changed_at = now() - make_interval(days => ${closed}) where lead_id = $1`, [lead.id]);
      await client.query("update messages set status = 'skipped' where lead_id = $1 and $2 > 4", [lead.id, age]);
      await client.query("commit");
    } catch (e) { await client.query("rollback"); throw e; } finally { client.release(); }
  }
  await service.rpc("create_due_messages");
  return c;
}

if (process.argv[1]?.endsWith("seed-demo.ts")) {
  const theme = (["red", "blue", "purple"] as const).find((x) => x === process.argv[2]) ?? "purple";
  seedDemo({ theme }).then((c) => {
    console.log(`${c.name} (${c.code}) is ready\nLogin ID: ${c.loginId}\nPassword: ${c.password}`);
    for (const p of Object.values(c.people)) console.log(`${p.name} (${p.role}): PIN ${p.pin}`);
    return pool.end();
  });
}
