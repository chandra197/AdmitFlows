import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { type Area, cookieSettings, forDevice, KEEP_COOKIE } from "./auth-cookies";
import type { Database } from "./database.types";
import { env } from "./env";

/** Acts as the signed-in college. The database's access rules apply to everything it does. */
export const db = cache((area: Area = "college") => signedInClient(area));

async function signedInClient(area: Area) {
  const store = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.publishableKey, {
    cookieOptions: cookieSettings(area),
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        const keep = store.get(KEEP_COOKIE)?.value !== "0";
        try {
          for (const { name, value, options } of list) store.set(name, value, forDevice(options, keep));
        } catch {
          // Pages can't set cookies. proxy.ts refreshes them instead.
        }
      },
    },
  });
}

/** Skips the access rules. Only for the control panel, file uploads and timed jobs, after checking who is asking. */
export const serviceDb = cache(() =>
  createClient<Database>(env.supabaseUrl, env.secretKey, { auth: { persistSession: false, autoRefreshToken: false } }),
);
