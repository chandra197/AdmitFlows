import type { Metadata } from "next";

export const metadata: Metadata = { title: "Home" };

/** Kept blank on purpose for now. */
export default function HomePage() {
  return <h1 className="sr-only">Home</h1>;
}
