import type { Metadata } from "next";
import { requireProfile } from "@/lib/session";
import { PinForm } from "./pin-form";

export const metadata: Metadata = { title: "Change PIN" };

export default async function PinPage() {
  const { profile } = await requireProfile();
  return <PinForm name={profile.name} length={profile.role === "admin" ? 6 : 4} />;
}
