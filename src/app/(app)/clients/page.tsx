import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, STAFF } from "@/lib/auth";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser(STAFF);
  const { q } = await searchParams;
  const clients = await prisma.client.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { inn: { contains: q } }, { legalName: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { name: "asc" },
    include: { _count: { select: { supplies: true } } },
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="h1">Клиенты</h1>
        <Link href="/clients/new" className="btn-primary ml-auto">+ Новый клиент</Link>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Поиск по названию или ИНН" className="input" />
        <button className="btn-secondary">Найти</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Название</th><th>ИНН</th><th className="hidden sm:table-cell">Телефон</th><th>Поставок</th></tr></thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id}>
                <td><Link className="text-indigo-700 hover:underline" href={`/clients/${c.id}`}>{c.name}</Link></td>
                <td>{c.inn}</td>
                <td className="hidden sm:table-cell">{c.phone}</td>
                <td>{c._count.supplies}</td>
              </tr>
            ))}
            {clients.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">Клиентов пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
