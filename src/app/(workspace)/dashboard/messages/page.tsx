import type { Metadata } from "next";
import Link from "next/link";
import { ScopeToggle } from "@/components/list-tools";
import { SendMessage } from "@/components/send-message";
import { dueMessages } from "@/lib/message-text";
import { one } from "@/lib/list-query";
import { requireProfile } from "@/lib/session";

export const metadata: Metadata = { title: "Messages to send" };

export default async function MessagesPage({ searchParams }: PageProps<"/dashboard/messages">) {
  const { profile, college } = await requireProfile();
  const asked = one((await searchParams).scope);
  const scope = asked === "team" || (asked !== "mine" && profile.role !== "counselor") ? "team" : "mine";
  const messages = await dueMessages({ year: college.admission_year, ...(scope === "mine" && { assignedTo: profile.id }) });
  return (
    <div className="max-w-4xl p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="h2">Messages to Send</h1><ScopeToggle scope={scope} /></div>
      <p className="hint mt-2">Send from the college&apos;s own WhatsApp, so parents&apos; chats stay with the college.</p>
      {messages.length === 0 && <p className="card mt-5 px-4 py-12 text-center text-muted">No messages to send right now. New ones appear every morning.</p>}
      <ul className="mt-5 space-y-3.5">
        {messages.map((m) => (
          <li key={m.id} className="card p-4">
            <div className="mb-2.5 flex flex-wrap justify-between gap-x-4 gap-y-1"><span><Link href={`/leads/${m.lead.id}`} className="font-semibold hover:underline">{m.lead.student}</Link> <span className="text-muted">{m.lead.number} · Parent: {m.lead.parent}</span></span><span className="hint">{m.name} · {m.assignedTo}</span></div>
            <SendMessage id={m.id} phone={m.phone} parent={m.lead.parent} text={m.text} files={m.files} />
          </li>
        ))}
      </ul>
    </div>
  );
}
