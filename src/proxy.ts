import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { type Area, cookieSettings, forDevice, KEEP_COOKIE } from "@/lib/auth-cookies";

/** Keeps the sign-in fresh. Who may see what is decided on each page and in the database, not here. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const area: Area = request.nextUrl.pathname.startsWith("/admin") ? "admin" : "college";
  const keep = request.cookies.get(KEEP_COOKIE)?.value !== "0";
  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: cookieSettings(area),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, forDevice(options, keep));
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/((?!_next/|api/|c/|icon.svg|favicon.ico).*)"] };
