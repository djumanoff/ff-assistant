import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, actScope, isStaff } from "@/lib/auth";
import { fmtDate, fmtMoney } from "@/lib/format";

export default async function ActsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requireUser();
  const { q } = await searchParams;
  const acts = await prisma.act.findMany({
    where: { ...actScope(u), ...(q ? { OR: [{ client: { name: { contains: q, mode: "insensitive" } } }, { taskNumber: { contains: q } }] } : {}) },
    orderBy: { createdAt: "desc" }, take: 200, include: { client: true },
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="h1">Акты выполненных работ</h1>
        {isStaff(u) && <Link href="/acts/new" className="btn-primary ml-auto">+ Новый акт</Link>}
      </div>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Клиент или № задания" className="input" /><button className="btn-secondary">Найти</button></form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>№</th><th>Дата</th><th>Контрагент</th><th>Задание</th><th className="text-right">Сумма</th></tr></thead>
          <tbody>
            {acts.map((a) => (
              <tr key={a.id}>
                <td><Link href={`/acts/${a.id}`} className="text-indigo-700 hover:underline">{String(a.number).padStart(5, "0")}</Link></td>
                <td>{fmtDate(a.date)}</td><td>{a.client.name}</td><td>{a.taskNumber}</td>
                <td className="text-right">{fmtMoney(a.total)}</td>
              </tr>
            ))}
            {acts.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Актов пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
