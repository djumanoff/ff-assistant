import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, STAFF, isManager } from "@/lib/auth";
import { createSupply } from "../actions";
import { ClientPicker } from "@/components/ClientPicker";

export default async function NewSupplyPage({ searchParams }: { searchParams: Promise<{ clientId?: string; error?: string }> }) {
  const u = await requireUser(STAFF);
  const { clientId, error } = await searchParams;
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, inn: true } });
  const operators = isManager(u)
    ? await prisma.user.findMany({ where: { role: { in: ["OPERATOR", "MANAGER", "ADMIN"] }, active: true }, orderBy: { name: "asc" } })
    : [];
  return (
    <div className="space-y-4">
      <h1 className="h1">Новая поставка</h1>
      <form action={createSupply} className="card space-y-4">
        <div>
          <div className="mb-1 flex items-center">
            <span className="label mb-0">Шаг 1. Клиент (контрагент)</span>
            <Link href="/clients/new?returnTo=supply" className="ml-auto text-sm text-indigo-700 hover:underline">+ Создать нового</Link>
          </div>
          <ClientPicker clients={clients} defaultId={clientId} />
          {error === "client" && <div className="mt-1 text-sm text-red-600">Выберите клиента</div>}
        </div>
        {operators.length > 0 && (
          <div>
            <label className="label">Оператор</label>
            <select name="operatorId" defaultValue={u.id} className="input">
              {operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">№ поставки WB (необязательно)</label>
            <input name="wbNumber" className="input" />
          </div>
          <div>
            <label className="label">Комментарий</label>
            <input name="comment" className="input" />
          </div>
        </div>
        <button className="btn-primary w-full sm:w-auto">Создать и начать сборку</button>
      </form>
    </div>
  );
}
