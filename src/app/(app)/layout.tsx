import Link from "next/link";
import { requireUser, isManager, isStaff } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/format";
import { logout } from "../login/actions";
import { NavLinks } from "@/components/NavLinks";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const links = [
    { href: "/supplies", label: "Поставки" },
    ...(isStaff(u) ? [{ href: "/clients", label: "Клиенты" }] : []),
    { href: "/acts", label: "Акты" },
    { href: "/documents", label: "Документы" },
    ...(isManager(u) ? [{ href: "/reports", label: "Отчёты" }] : []),
    ...(u.role === "ADMIN" ? [{ href: "/admin", label: "Настройки" }] : []),
  ];
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2">
          <Link href="/" className="shrink-0 font-bold text-indigo-600">ФФ</Link>
          <NavLinks links={links} />
          <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-slate-500">
            <span className="hidden sm:inline">{u.name} · {ROLE_LABEL[u.role]}</span>
            <form action={logout}><button className="rounded px-2 py-1 hover:bg-slate-100">Выйти</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-3 sm:p-4">{children}</main>
    </div>
  );
}
