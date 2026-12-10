import { prisma } from "@/lib/db";
import { requireUser, MANAGERS } from "@/lib/auth";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/format";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
  const monthAgo = new Date(Date.now() - 30 * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
  const from = sp.from || monthAgo;
  const to = sp.to || today;
  const range = { gte: new Date(`${from}T00:00:00+03:00`), lte: new Date(`${to}T23:59:59+03:00`) };

  const [statusCounts, movement] = await Promise.all([
    prisma.supply.groupBy({ by: ["status"], _count: true }),
    prisma.$queryRaw<{ day: string; client: string; qty: bigint; supplies: bigint }[]>`
      SELECT to_char(l."createdAt" AT TIME ZONE 'Europe/Moscow', 'YYYY-MM-DD') AS day, c.name AS client,
             SUM(l.delta) AS qty, COUNT(DISTINCT l."supplyId") AS supplies
      FROM "ScanLog" l JOIN "Supply" s ON s.id = l."supplyId" JOIN "Client" c ON c.id = s."clientId"
      WHERE l.undone = false AND l.kind <> 'move' AND l."createdAt" BETWEEN ${range.gte} AND ${range.lte}
      GROUP BY 1, 2 ORDER BY 1 DESC, 2`,
  ]);

  return (
    <div className="space-y-4">
      <h1 className="h1">Отчёты</h1>
      <section className="card">
        <h2 className="mb-2 font-semibold">Статусы поставок</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <a key={k} href={`/supplies?status=${k}`} className={`badge px-3 py-1 text-sm ${STATUS_COLOR[k as keyof typeof STATUS_COLOR]}`}>
              {v}: {statusCounts.find((s) => s.status === k)?._count ?? 0}
            </a>
          ))}
        </div>
      </section>
      <section className="card space-y-2">
        <h2 className="font-semibold">Движение товара (отсканировано в поставки)</h2>
        <form className="flex flex-wrap items-end gap-2">
          <div><label className="label">с</label><input type="date" name="from" defaultValue={from} className="input py-1" /></div>
          <div><label className="label">по</label><input type="date" name="to" defaultValue={to} className="input py-1" /></div>
          <button className="btn-secondary">Показать</button>
        </form>
        <table className="table">
          <thead><tr><th>Дата</th><th>Клиент</th><th className="text-right">Поставок</th><th className="text-right">Товаров, шт.</th></tr></thead>
          <tbody>
            {movement.map((m) => (
              <tr key={m.day + m.client}><td>{m.day}</td><td>{m.client}</td><td className="text-right">{String(m.supplies)}</td><td className="text-right">{String(m.qty)}</td></tr>
            ))}
            {movement.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-slate-500">Нет данных за период</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
