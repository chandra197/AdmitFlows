"use client";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/brand";
import { Notice } from "@/components/forms";
import { Icon } from "@/components/icons";
import { PinBoxes } from "@/components/pin-boxes";
import { roleLabel } from "@/lib/format";
import { chooseOwnPin, openProfile, type PinState, signOut } from "../actions";

type Profile = { id: string; name: string; role: string; photo: string | null; locked: boolean };

export function ProfilePicker({ profiles }: { profiles: Profile[] }) {
  const [chosen, setChosen] = useState<Profile | null>(null);
  if (chosen) return <EnterPin key={chosen.id} profile={chosen} onBack={() => setChosen(null)} />;
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-7 text-center md:py-16">
      <h1 className="text-[23px] font-bold tracking-tight md:text-[28px]">Who is using this?</h1>
      <p className="mt-2 text-[15.5px] text-muted">Choose your profile to continue.</p>
      <div className="mt-6 flex w-full max-w-[780px] flex-wrap justify-center gap-3 md:mt-10 md:gap-6">
        {profiles.map((p) => (
          <button key={p.id} type="button" onClick={() => setChosen(p)} className="card flex w-[calc(50%-6px)] flex-col items-center rounded-xl px-3 pt-5 pb-4 shadow-xs hover:border-brand hover:bg-tint sm:w-[236px] md:pt-6 md:pb-5">
            <Avatar name={p.name} src={p.photo} size={84} />
            <b className="mt-3 text-base font-semibold break-words">{p.name}</b>
            <span className="text-muted">{roleLabel[p.role]}</span>
          </button>
        ))}
      </div>
      <form action={signOut} className="mt-9"><button className="link text-[14.5px]">Sign out of college</button></form>
    </main>
  );
}

const pinMessage: Record<string, string> = {
  weak_pin: "That PIN is too easy to guess. Avoid repeated digits and 1234.",
  same_pin: "Choose a PIN that is different from the temporary one.",
  bad_pin: "Enter every digit of the PIN.",
  mismatch: "The two PINs don't match. Enter them again.",
  error: "Something went wrong. Please try again.",
  not_found: "This profile is no longer available. Go back and choose again.",
};

function EnterPin({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const length = profile.role === "admin" ? 6 : 4;
  const [state, setState] = useState<PinState>(profile.locked ? { result: "locked" } : null);
  const [pin, setPin] = useState("");
  const [temporary, setTemporary] = useState<string | null>(null);
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, start] = useTransition();

  function submit(value: string) {
    start(async () => {
      const r = await openProfile(profile.id, value);
      if (r?.result === "must_set_pin") { setTemporary(value); setState(null); } else setState(r);
      setPin("");
    });
  }
  function save() {
    if (next.length < length) return setState({ result: "bad_pin" });
    if (next !== again) { setAgain(""); return setState({ result: "mismatch" }); }
    start(async () => { setState(await chooseOwnPin(profile.id, temporary!, next)); setNext(""); setAgain(""); });
  }
  const locked = state?.result === "locked";

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-7 text-center md:py-16">
      <Avatar name={profile.name} src={profile.photo} />
      <h1 className="mt-4 text-[23px] font-bold tracking-tight md:text-[28px]">{profile.name}</h1>
      <p className="mt-1 text-[15.5px] text-muted">{roleLabel[profile.role]}</p>

      {locked ? (
        <div className="mt-5 flex max-w-[430px] items-center gap-2.5 rounded-lg bg-[#fdeeed] px-4 py-3 text-left text-[14.5px] leading-normal text-[#8f1d17]" role="alert">
          <Icon name="lock" /><span><b>This profile is locked</b> after 5 wrong PINs. {profile.role === "admin" ? "Ask another admin to reset your PIN in Settings, or contact AdmitFlows support." : "Ask your admin to reset your PIN in Settings."}</span>
        </div>
      ) : temporary ? (
        <>
          <div className="mt-5 flex max-w-[430px] items-center gap-2.5 rounded-lg bg-tint px-4 py-3 text-left text-[14.5px] leading-normal"><Icon name="key" />You used the temporary PIN. Now choose your own.</div>
          <h2 className="mt-6 font-semibold">New {length}-digit PIN</h2>
          <PinBoxes label={`New ${length}-digit PIN`} length={length} value={next} onChange={setNext} autoFocus />
          <h2 className="mt-6 font-semibold">Enter it again</h2>
          <PinBoxes label="Enter it again" length={length} value={again} onChange={setAgain} />
          {state?.result && <Notice kind="error" className="mt-5 max-w-[430px] text-left">{pinMessage[state.result] ?? pinMessage.error}</Notice>}
          <button type="button" className="btn btn-primary mt-7 h-12 w-[300px] max-w-full text-base font-semibold" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save PIN"}</button>
        </>
      ) : (
        <>
          <h2 className="mt-6 font-semibold">Enter your {length}-digit PIN</h2>
          <PinBoxes label={`Enter your ${length}-digit PIN`} length={length} value={pin} onChange={setPin} onComplete={submit} autoFocus disabled={busy} invalid={state?.result === "wrong_pin"} keypad />
          {state?.result === "wrong_pin" && <Notice kind="error" className="mt-5 max-w-[430px] text-left">Wrong PIN. You have {state.triesLeft} {state.triesLeft === 1 ? "try" : "tries"} left before this profile is locked.</Notice>}
          {state?.result && state.result !== "wrong_pin" && <Notice kind="error" className="mt-5 max-w-[430px] text-left">{pinMessage[state.result] ?? pinMessage.error}</Notice>}
          <p className="mt-5 max-w-[430px] text-muted">{profile.role === "admin" ? "Admin profiles use a longer PIN because they can delete leads and change settings." : "Forgot your PIN? Ask your admin to reset it."}</p>
        </>
      )}
      <button type="button" className="link mt-7 text-[14.5px]" onClick={onBack}>Choose another profile</button>
    </main>
  );
}
