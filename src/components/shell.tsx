"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut, switchProfile } from "@/app/(auth)/actions";
import { roleLabel } from "@/lib/format";
import { Avatar, CollegeLogo } from "./brand";
import { Icon, type IconName } from "./icons";

const menu: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/leads", label: "Leads", icon: "leads" },
  { href: "/leads/new", label: "Enroll Lead", icon: "enroll" },
  { href: "/reports", label: "Reports", icon: "reports" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

type Props = { theme: string; college: string; tagline: string | null; logo: string | null; profile: { name: string; role: string; managesStaff: boolean; photo: string | null }; children: React.ReactNode };

export function Shell({ theme, college, tagline, logo, profile, children }: Props) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const current = path.startsWith("/follow-ups") ? "/dashboard" : path === "/leads/new" ? path : menu.findLast((m) => m.href !== "/leads/new" && (path === m.href || path.startsWith(`${m.href}/`)))?.href;
  return (
    <div data-theme={theme} className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-30 flex h-[58px] items-center justify-between bg-header px-3 text-white md:h-[72px] md:px-4 print:hidden">
        <button type="button" className="grid size-10 place-items-center rounded-md md:hidden" aria-label={drawer ? "Close menu" : "Open menu"} aria-expanded={drawer} onClick={() => setDrawer(!drawer)}><Icon name={drawer ? "close" : "menu"} size={25} /></button>
        <span className="hidden md:block"><CollegeLogo src={logo} name={college} /></span>
        <div className="absolute inset-x-16 truncate text-center"><div className="truncate text-[17px] font-semibold tracking-tight md:text-[23px]">{college}</div>{tagline && <div className="hidden truncate text-xs text-white/75 md:block">{tagline}</div>}</div>
        <ProfileMenu profile={profile} />
      </header>
      <div className="flex flex-1">
        <nav aria-label="Main menu" className="sticky top-[72px] hidden h-[calc(100dvh-72px)] shrink-0 md:flex print:hidden">
          <div className="flex w-[70px] flex-col items-center gap-3 border-t border-r border-white/10 bg-rail pt-6 text-white/80">
            {menu.map((m) => <Link key={m.href} href={m.href} tabIndex={-1} aria-hidden="true" title={m.label} className={`grid size-[46px] place-items-center rounded-[9px] hover:text-white ${current === m.href ? "bg-rail-active text-white" : ""}`}><Icon name={m.icon} size={25} /></Link>)}
          </div>
          <div className="hidden w-[190px] flex-col gap-3 border-t border-white/10 bg-side px-3.5 pt-6 text-[16px] text-white/90 lg:flex 2xl:w-[300px] 2xl:text-[17px]">
            {menu.map((m) => <Link key={m.href} href={m.href} aria-current={current === m.href ? "page" : undefined} className={`flex h-[46px] items-center rounded-lg px-3.5 hover:text-white ${current === m.href ? "bg-active text-white" : ""}`}>{m.label}</Link>)}
          </div>
        </nav>
        {drawer && (
          <nav aria-label="Main menu" className="fixed inset-x-0 top-[58px] bottom-0 z-20 overflow-y-auto bg-side px-3.5 py-4 text-[17px] text-white md:hidden">
            {menu.map((m) => <Link key={m.href} href={m.href} onClick={() => setDrawer(false)} aria-current={current === m.href ? "page" : undefined} className={`mb-1.5 flex h-[52px] items-center gap-3.5 rounded-[9px] px-3.5 ${current === m.href ? "bg-active" : ""}`}><Icon name={m.icon} size={23} />{m.label}</Link>)}
          </nav>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function ProfileMenu({ profile }: { profile: Props["profile"] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  const item = "flex w-full items-center gap-3 rounded-[7px] px-3 py-2.5 text-left hover:bg-neutral-100";
  return (
    <div ref={box} className="relative z-10">
      <button type="button" className="grid size-10 place-items-center rounded-full" aria-label={`Profile menu, ${profile.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="user" size={30} /></button>
      {open && (
        <div className="absolute top-12 right-0 w-[270px] rounded-[10px] border border-line bg-white p-2 text-[15px] text-ink shadow-xl">
          <div className="mb-1.5 flex items-center gap-3 border-b border-[#e2e2e6] px-3 pt-1.5 pb-3.5"><Avatar name={profile.name} src={profile.photo} size={42} /><span className="min-w-0"><span className="block truncate font-medium">{profile.name}</span><span className="block text-[13px] text-muted">{roleLabel[profile.role]}</span></span></div>
          <form action={switchProfile}><button className={item}><Icon name="switch" />Switch Profile</button></form>
          {profile.managesStaff && <Link href="/settings/staff" className={item} onClick={() => setOpen(false)}><Icon name="enroll" />Add or Manage Staff</Link>}
          <Link href="/settings/pin" className={item} onClick={() => setOpen(false)}><Icon name="key" />Change PIN</Link>
          <form action={signOut}><button className={item}><Icon name="signout" />Sign out of college</button></form>
        </div>
      )}
    </div>
  );
}
