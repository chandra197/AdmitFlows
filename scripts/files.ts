/** Copies logos, photos and PDFs out of Supabase Storage, or puts them back: npx tsx scripts/files.ts download|upload folder */
import { createClient } from "@supabase/supabase-js";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const BUCKET = "college-files";
const types: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

async function main() {
  const [action, folder] = process.argv.slice(2);
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!["download", "upload"].includes(action) || !folder || !url || !key) throw new Error("Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... npx tsx scripts/files.ts download|upload folder");
  const bucket = createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET);
  await mkdir(folder, { recursive: true });
  let count = 0;
  if (action === "upload") {
    for (const path of (await readdir(folder, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))) {
      const name = path.slice(join(folder, "/").length);
      const { error } = await bucket.upload(name, await readFile(path), { upsert: true, contentType: types[name.split(".").pop()!], cacheControl: "31536000" });
      if (error) throw new Error(`${name}: ${error.message}`);
      count++;
    }
  } else {
    const list = async (prefix: string) => {
      const all = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await bucket.list(prefix, { limit: 100, offset });
        if (error) throw error;
        all.push(...data);
        if (data.length < 100) return all;
      }
    };
    // One folder per college, with its files directly inside.
    for (const college of await list("")) for (const file of await list(college.name)) {
      const name = `${college.name}/${file.name}`, { data, error } = await bucket.download(name);
      if (error) throw new Error(`${name}: ${error.message}`);
      await mkdir(dirname(join(folder, name)), { recursive: true });
      await writeFile(join(folder, name), Buffer.from(await data.arrayBuffer()));
      count++;
    }
  }
  console.log(`${count} files ${action}ed`);
}
main().catch((e) => { console.error(e); process.exit(1); });
