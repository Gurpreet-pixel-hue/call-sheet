import type { Metadata } from "next";
import { Shared } from "@/components/Shared";

export const metadata: Metadata = { title: "Shared release", robots: { index: false } };

export default function Page() {
  return <Shared />;
}
