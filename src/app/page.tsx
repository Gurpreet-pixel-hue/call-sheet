import { Home } from "@/components/Home";
import { DESIGN } from "@/lib/design";
import { localDay } from "@/lib/release";
import { listReleases } from "@/lib/server/store";

export const dynamic = "force-dynamic";

export default function Page() {
  return <Home initial={listReleases()} day={localDay()} design={DESIGN} />;
}
