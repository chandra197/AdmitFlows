import type { CookieOptions } from "@supabase/ssr";

// The control panel and the college workspace keep separate sign-ins, so both can be open in one browser.
export type Area = "college" | "admin";
export const cookieName: Record<Area, string> = { college: "af-college", admin: "af-admin" };
export const KEEP_COOKIE = "af-keep";

export function cookieSettings(area: Area): CookieOptions & { name: string } {
  return { name: cookieName[area], httpOnly: true, sameSite: "lax", path: "/", secure: process.env.SITE_URL?.startsWith("https://") ?? false };
}

/** Without "Keep this device signed in", the cookie ends when the browser closes. */
export function forDevice(options: CookieOptions, keep: boolean): CookieOptions {
  if (keep || options.maxAge === 0) return options;
  return { ...options, maxAge: undefined, expires: undefined };
}
