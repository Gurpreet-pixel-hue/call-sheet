import Link from "next/link";
import { Nav } from "@/components/Nav";

export default function NotFound() {
  return (
    <>
      <Nav />
      <main className="message pad">
        <h1>That page is not on the sheet</h1>
        <p><Link href="/">Go to the call sheet</Link></p>
      </main>
    </>
  );
}
