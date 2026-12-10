import { prisma } from "@/lib/db";
import { requireUser, STAFF, getSupplyForUser } from "@/lib/auth";
import { taskNo } from "@/lib/format";
import { ActForm } from "@/components/ActForm";
import { loadActFormDeps } from "../formData";

export default async function NewActPage({ searchParams }: { searchParams: Promise<{ supplyId?: string }> }) {
  const u = await requireUser(STAFF);
  const { supplyId } = await searchParams;
  const supply = supplyId && (await getSupplyForUser(u, supplyId))
    ? await prisma.supply.findUnique({ where: { id: supplyId }, include: { operator: true, boxes: { include: { items: true } } } })
    : null;
  const deps = await loadActFormDeps();
  const total = supply ? supply.boxes.reduce((a, b) => a + b.items.reduce((x, i) => x + i.quantity, 0), 0) : null;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
  return (
    <div className="space-y-3">
      <h1 className="h1">Новый акт выполненных работ</h1>
      {supply && <div className="text-sm text-slate-500">По заданию №{taskNo(supply.number)}. Количество в первой строке подставлено из сканирования ({total} шт.), его можно изменить.</div>}
      <ActForm
        {...deps}
        initial={{
          clientId: supply?.clientId ?? "",
          supplyId: supply?.id ?? null,
          taskNumber: supply ? taskNo(supply.number) : "",
          operatorName: supply?.operator.name ?? u.name,
          date: today,
          rows: deps.services.map((s, i) => ({
            checked: i === 0,
            name: s.name,
            price: s.defaultPrice == null ? null : Number(s.defaultPrice),
            qty: total && total > 0 ? total : null,
          })),
        }}
      />
    </div>
  );
}
