import type { Metadata } from "next";
import { LiveBoard } from "@/components/LiveBoard";
import { localDay } from "@/lib/release";
import { listReleases } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live" };

export default function Page() {
  return <LiveBoard initial={listReleases()} day={localDay()} />;
}
