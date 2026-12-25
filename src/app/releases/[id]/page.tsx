import type { Metadata } from "next";
import { ReleasePage } from "@/components/ReleasePage";
import { localDay } from "@/lib/release";
import { getRelease, listReleases } from "@/lib/server/store";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = getRelease((await params).id);
  return r ? { title: r.title, openGraph: { title: r.title, description: r.kind, images: [`/og-${process.env.NEXT_PUBLIC_DESIGN === "b" ? "b" : "c"}.png`] } } : { title: "Release" };
}

export default async function Page({ params }: Props) {
  return <ReleasePage id={(await params).id} initial={listReleases()} day={localDay()} />;
}
