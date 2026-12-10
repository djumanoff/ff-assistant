import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, STAFF, actScope } from "@/lib/auth";
import { ActForm } from "@/components/ActForm";
import { loadActFormDeps } from "../../formData";

export default async function EditActPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(STAFF);
  const { id } = await params;
  const act = await prisma.act.findFirst({ where: { id, ...actScope(u) }, include: { lines: { orderBy: { sortOrder: "asc" } } } });
  if (!act) notFound();
  const deps = await loadActFormDeps();
  // Сначала строки акта, затем неотмеченные услуги из справочника, которых в акте нет
  const used = new Set(act.lines.map((l) => l.name));
  const serviceNames = new Set(deps.services.map((s) => s.name));
  const rows = [
    ...act.lines.map((l) => ({ checked: true, name: l.name, price: Number(l.price), qty: Number(l.quantity), custom: !serviceNames.has(l.name) })),
    ...deps.services.filter((s) => !used.has(s.name)).map((s) => ({
      checked: false, name: s.name, price: s.defaultPrice == null ? null : Number(s.defaultPrice), qty: act.lines[0] ? Number(act.lines[0].quantity) : null,
    })),
  ];
  return (
    <div className="space-y-3">
      <h1 className="h1">Редактирование акта №{String(act.number).padStart(5, "0")}</h1>
      <ActForm {...deps} initial={{
        id: act.id, clientId: act.clientId, supplyId: act.supplyId, taskNumber: act.taskNumber, operatorName: act.operatorName,
        date: act.date.toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" }), rows,
      }} />
    </div>
  );
}
