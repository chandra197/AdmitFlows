/** Turns "98765 43210", "098765-43210" or "+91 98765 43210" into +919876543210. Returns null if it can't be a phone number. */
export function normalizePhone(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw || /[^\d\s()+.\-]/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") || raw.startsWith("00")) {
    const full = raw.startsWith("+") ? digits : digits.slice(2);
    if (full.startsWith("91") && full.length !== 12) return null;
    return /^[1-9]\d{7,14}$/.test(full) ? `+${full}` : null;
  }
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return local.length === 10 ? `+91${local}` : null;
}

export function displayPhone(phone: string | null | undefined): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(phone ?? "");
  return match ? `+91 ${match[1]} ${match[2]}` : (phone ?? "");
}

export function whatsAppLink(phone: string, text?: string): string {
  const base = `https://wa.me/${phone.replace(/\D/g, "")}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** Colleges can sign in with a phone number. Supabase wants an email, so phone logins get a made-up one. */
export function loginEmail(loginId: string): string | null {
  const id = loginId.trim().toLowerCase();
  if (id.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id) ? id : null;
  const phone = normalizePhone(id);
  return phone ? `${phone.slice(1)}@phone-login.invalid` : null;
}

export function canonicalLoginId(loginId: string): string | null {
  const id = loginId.trim().toLowerCase();
  return id.includes("@") ? loginEmail(id) : normalizePhone(id);
}
