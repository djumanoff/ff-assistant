"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="flex min-w-0 gap-1 overflow-x-auto text-sm">
      {links.map((l) => {
        const active = path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href}
            className={`whitespace-nowrap rounded-md px-2 py-1 ${active ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-600 hover:bg-slate-100"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
