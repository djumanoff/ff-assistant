import Link from "next/link";
import type { Prisma, SupplyStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, supplyScope, isStaff } from "@/lib/auth";
import { STATUS_LABEL, STATUS_COLOR, fmtDateTime, taskNo } from "@/lib/format";

export default async function SuppliesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const u = await requireUser();
  const { status, q } = await searchParams;
  const where: Prisma.SupplyWhereInput = { ...supplyScope(u) };
  if (status && status in STATUS_LABEL) where.status = status as SupplyStatus;
  if (q) {
    const n = Number(q);
    where.OR = [
      { client: { name: { contains: q, mode: "insensitive" } } },
      { wbNumber: { contains: q } },
      ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : []),
    ];
  }
  const supplies = await prisma.supply.findMany({
    where, orderBy: { createdAt: "desc" }, take: 200,
    include: { client: true, operator: true, boxes: { include: { items: true, warehouse: true } } },
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="h1">Поставки</h1>
        {isStaff(u) && <Link href="/supplies/new" className="btn-primary ml-auto">+ Новая поставка</Link>}
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="№ задания, клиент, № WB" className="input min-w-0 flex-1" />
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">Все статусы</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-secondary">Показать</button>
      </form>
      <div className="grid gap-2">
        {supplies.map((s) => {
          const total = s.boxes.reduce((a, b) => a + b.items.reduce((x, i) => x + i.quantity, 0), 0);
          const whs = [...new Set(s.boxes.map((b) => b.warehouse?.name).filter(Boolean))];
          return (
            <Link key={s.id} href={`/supplies/${s.id}`} className="card block hover:border-indigo-300">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">№{taskNo(s.number)}</span>
                <span>{s.client.name}</span>
                <span className={`badge ml-auto ${STATUS_COLOR[s.status]}`}>{STATUS_LABEL[s.status]}</span>
              </div>
              <div className="mt-1 text-sm text-slate-500">
                {fmtDateTime(s.createdAt)} · {s.operator.name} · коробок: {s.boxes.length} · товаров: {total}
                {whs.length > 0 && <> · {whs.join(", ")}</>}
              </div>
            </Link>
          );
        })}
        {supplies.length === 0 && <div className="card text-center text-slate-500">Поставок нет</div>}
      </div>
    </div>
  );
}
