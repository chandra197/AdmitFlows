"use client";
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return <main className="grid min-h-[60dvh] place-items-center p-6 text-center"><div><h1 className="text-xl font-bold">This page didn&apos;t load</h1><p className="mt-2 text-muted">Check your internet connection and try again. Anything you already saved is safe.</p><button type="button" className="btn btn-primary mt-6" onClick={retry}>Try again</button></div></main>;
}
