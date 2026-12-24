import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { Notice } from "@/components/forms";
import { env } from "@/lib/env";
import { requirePlatformAdmin } from "@/lib/session";
import { Comparison } from "./comparison";

export const metadata: Metadata = { title: "Compare AI models" };
export const maxDuration = 90;

export default async function ComparePage() {
  await requirePlatformAdmin();
  return (
    <>
      <AdminHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
        <Link href="/admin" className="link">Back to colleges</Link>
        <h1 className="h2 mt-3">Compare AI models for spoken notes</h1>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">Both models read the same 12 made-up notes and fill in the form. The right answers are known, so mistakes are marked. No college&apos;s data is used.</p>
        {env.anthropicKey ? <Comparison /> : <Notice kind="warn" className="mt-6">Add <b>ANTHROPIC_API_KEY</b> on the website&apos;s Environment page in Render first. Then come back here.</Notice>}
      </main>
    </>
  );
}
