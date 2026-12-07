"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Clock3, ScanLine } from "lucide-react";

const links = [
  { href: "/", label: "Scanner", icon: ScanLine },
  { href: "/history", label: "History", icon: Clock3 },
  { href: "/saved", label: "Saved", icon: Bookmark },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" href="/" aria-label="ProductIQ home">
          <span className="brand-mark"><ScanLine size={19} strokeWidth={2.4} /></span>
          <span>Product<span className="brand-accent">IQ</span></span>
        </Link>
        <nav className="topnav" aria-label="Main navigation">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              className={`topnav-link${pathname === href ? " active" : ""}`}
              href={href}
              key={href}
            >
              <Icon size={16} strokeWidth={1.9} />
              {label}
            </Link>
          ))}
        </nav>
        <span className="tagline">Identify. Understand. Stay Informed.</span>
      </div>
    </header>
  );
}
