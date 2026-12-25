import Link from "next/link";

export function Nav({ onAdd }: { onAdd?: () => void }) {
  return (
    <nav className="nav pad" aria-label="Main">
      <Link className="mark" href="/">Call Sheet</Link>
      <ul>
        <li className="extra"><Link href="/#coming">Upcoming</Link></li>
        <li className="extra"><Link href="/#released">Released</Link></li>
        <li><Link href="/live">Live</Link></li>
        {onAdd && <li><button type="button" onClick={onAdd}>Add release</button></li>}
      </ul>
    </nav>
  );
}
