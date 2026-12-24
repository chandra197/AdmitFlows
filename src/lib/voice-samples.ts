import type { Answer, VoiceContext } from "./voice-note";

/** Made-up notes with known right answers, for comparing AI models. No real family is in here. */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const batches = (first: number, ...names: string[]) => names.map((name, i) => ({ id: id(first + i), name, is_active: true }));
export const SAMPLE_PEOPLE = { student: "Ananya Reddy", parent: "Suresh Reddy" };
/** A new lead for MPC, on Wednesday 14 April 2027. The day is fixed, so the right dates never change. */
export const SAMPLE_CONTEXT: VoiceContext = {
  today: "2027-04-14",
  now: { status_id: id(1), course_id: id(11), batch_id: "", is_high_priority: false, school_name: "", city: "" },
  statuses: ["New", "Contacted", "Campus Visit Scheduled", "Visited", "Fee Discussed", "Admitted", "Lost"].map((name, i) => ({ id: id(i + 1), name, category: name === "Admitted" ? "admitted" : name === "Lost" ? "lost" : "open", is_active: true })),
  courses: [
    { id: id(11), name: "MPC", is_active: true, batches: batches(21, "Spark", "Regular") }, { id: id(12), name: "BiPC", is_active: true, batches: batches(31, "NEET Topper", "Regular") },
    { id: id(13), name: "MEC", is_active: true, batches: [] }, { id: id(14), name: "CEC", is_active: true, batches: [] },
  ],
};

export const FIELDS = { status: "Status", next_follow_up: "Next call", group: "Group", batch: "Batch", high_priority: "Priority", school_name: "School", city: "City", lost_reason: "Lost reason" } as const;
export type Field = keyof typeof FIELDS;
type Value = string | boolean | null;
/** Every value that counts as right. A field that is not listed has to stay empty. A pattern matches free text. */
type Sample = { title: string; heard: string; right: Partial<Record<Field, Value[] | RegExp>> };
const SPOKE = [null, "Contacted"], FEES = [...SPOKE, "Fee Discussed"];

export const SAMPLES: Sample[] = [
  { title: "Simple, English", heard: "Spoke to Ananya's father. He wants MPC with hostel, fees are a concern. Call back Saturday.", right: { status: FEES, next_follow_up: ["2027-04-17"] } },
  { title: "New group, Telugu", heard: "Ananya వాళ్ళ నాన్నతో మాట్లాడాను. వాళ్ళకి BiPC కావాలి, hostel కూడా కావాలి. సోమవారం మళ్ళీ call చేయమన్నారు.", right: { status: SPOKE, next_follow_up: ["2027-04-19"], group: ["BiPC"] } },
  { title: "Fees, Hindi", heard: "Ananya के papa से बात हुई. उनको fees थोड़ी ज़्यादा लग रही है. कल शाम को वापस call करना है.", right: { status: FEES, next_follow_up: ["2027-04-15"] } },
  { title: "Campus visit, Telugu", heard: "వాళ్ళ అమ్మతో మాట్లాడాను. శుక్రవారం college చూడటానికి వస్తామన్నారు, campus visit fix చేశాం.", right: { status: ["Campus Visit Scheduled"], next_follow_up: [null, "2027-04-16"] } },
  { title: "Joined elsewhere, English", heard: "Called the mother. They have already joined another college in Dilsukhnagar, so they are not interested any more.", right: { status: ["Lost"], lost_reason: /college|joined/i } },
  { title: "Still deciding, Telugu", heard: "నాన్న fees ఎక్కువ అంటున్నారు, వేరే colleges కూడా చూస్తున్నారు, ఇంకా decide చేయలేదు. మూడు రోజుల తర్వాత call చేయాలి.", right: { status: FEES, next_follow_up: ["2027-04-17"] } },
  { title: "Changes their mind, English", heard: "He said call on Saturday, no wait, Saturday they are travelling, so call on Monday. They were asking for MPC earlier but now they want BiPC, the NEET Topper batch.", right: { status: SPOKE, next_follow_up: ["2027-04-19"], group: ["BiPC"], batch: ["NEET Topper"] } },
  { title: "Parents disagree, Telugu and English", heard: "Father MPC అంటున్నారు కానీ mother కి BiPC కావాలి. ఇద్దరూ మాట్లాడుకుని చెప్తామన్నారు. Sunday call చేయాలి.", right: { status: SPOKE, next_follow_up: ["2027-04-18"] } },
  { title: "Nobody answered, English", heard: "Rang twice, nobody picked up. Try again tomorrow morning.", right: { status: [null], next_follow_up: ["2027-04-15"] } },
  { title: "Urgent, Hindi", heard: "यह बहुत urgent lead है. पापा जल्दी admission लेना चाहते हैं, MPC Spark batch में. कल सुबह call करके documents बताने हैं.", right: { status: SPOKE, next_follow_up: ["2027-04-15"], batch: ["Spark"], high_priority: [true] } },
  { title: "Admission done, Telugu", heard: "Ananya admission confirm అయింది, fees కూడా కట్టేశారు. BiPC Regular batch.", right: { status: ["Admitted"], group: ["BiPC"], batch: ["Regular"] } },
  { title: "School, city and a date, Telugu", heard: "వాళ్ళు Uppal లో ఉంటారు, అమ్మాయి ZPHS Uppal లో చదువుతోంది. ఇరవయ్యో తారీఖున results వస్తాయి, ఆ మరుసటి రోజు call చేయాలి.", right: { status: SPOKE, next_follow_up: ["2027-04-21"], school_name: /ZPHS/i, city: /uppal/i } },
];

/** Saying what the lead already has, such as MPC, changes nothing, so it counts as empty. */
function plain(field: Field, value: Value): Value {
  if (field === "status" && value === "New" || field === "group" && value === "MPC" || value === false) return null;
  return typeof value === "string" ? value.trim() || null : value;
}

/** The fields this answer got wrong. */
export function mistakes(sample: Sample, answer: Answer): Field[] {
  return (Object.keys(FIELDS) as Field[]).filter((field) => {
    const right = sample.right[field] ?? [null], value = plain(field, answer[field]);
    return right instanceof RegExp ? !(typeof value === "string" && right.test(value)) : !right.includes(value);
  });
}
export const rightAnswer = (sample: Sample, field: Field) => { const r = sample.right[field]; return r instanceof RegExp ? "as spoken" : String((r ?? [null]).find((v) => v !== null) ?? "empty"); };
