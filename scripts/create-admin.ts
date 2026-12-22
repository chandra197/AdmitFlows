/** Creates the first AdmitFlows control-panel login on a local database: npx tsx scripts/create-admin.ts email password name */
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const [email, password, name = "Admin"] = process.argv.slice(2);
if (!email || !password) throw new Error("Usage: npx tsx scripts/create-admin.ts email password name");
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
async function main() {
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const { error: e } = await db.from("platform_admins").insert({ user_id: data.user.id, name });
  if (e) throw e;
  console.log(`Control panel login created for ${email}`);
}
main();
