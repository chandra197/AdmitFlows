const IST = "Asia/Kolkata";

/** Today in India as YYYY-MM-DD. */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 14 Apr 2027. Takes a date or a timestamp. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return new Intl.DateTimeFormat("en-GB", { timeZone: value.length === 10 ? "UTC" : IST, day: "numeric", month: "short", year: "numeric" }).format(d).replace("Sept", "Sep");
}

/** 14 Apr 2027, 16:20 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
  return `${formatDate(value)}, ${time}`;
}

export const formatNumber = (n: number) => new Intl.NumberFormat("en-IN").format(n);

export const roleLabel: Record<string, string> = { admin: "Admin", counselor: "Counselor", receptionist: "Receptionist" };

export function initials(name: string): string {
  const parts = name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export type Period = { key: string; label: string; from: string | null; to: string | null };

/** The period picker on Dashboard and Reports. Weeks start on Monday. */
export function resolvePeriod(params: { period?: string; from?: string; to?: string }, fallback: "today" | "season", today = todayIST()): Period {
  const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  if (params.period === "custom" && isDate(params.from) && isDate(params.to)) {
    const [from, to] = [params.from!, params.to!].sort();
    return { key: "custom", label: `${formatDate(from)} to ${formatDate(to)}`, from, to };
  }
  const key = ["today", "week", "month", "season"].includes(params.period ?? "") ? params.period! : fallback;
  if (key === "today") return { key, label: "Today", from: today, to: today };
  if (key === "week") {
    const day = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return { key, label: "This Week", from: addDays(today, -day), to: today };
  }
  if (key === "month") return { key, label: "This Month", from: `${today.slice(0, 8)}01`, to: today };
  return { key: "season", label: "All Time", from: null, to: null };
}
