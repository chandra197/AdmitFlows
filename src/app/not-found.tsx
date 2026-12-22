import Link from "next/link";

export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1><p className="mt-2 text-muted">It may have been moved or deleted.</p><Link href="/" className="btn btn-primary mt-6">Go to AdmitFlows</Link></div></main>;
}
