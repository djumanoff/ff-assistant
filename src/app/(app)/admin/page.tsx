import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getExecutor } from "@/lib/settings";
import { ROLE_LABEL } from "@/lib/format";
import { saveUser, saveWarehouse, saveService, saveExecutor } from "./actions";

const EXEC_FIELDS: [string, string][] = [
  ["name", "Наименование"], ["legalAddress", "Юридический адрес"], ["innKpp", "ИНН/КПП"], ["account", "Расчётный счёт"],
  ["corrAccount", "Кор. счёт"], ["bank", "Банк"], ["swift", "SWIFT"], ["bik", "БИК"], ["corrBank", "Корр. банк"],
  ["corrBankBik", "БИК корр. банка"], ["corrBankAccount", "К/с корр. банка"], ["corrBankSwift", "SWIFT корр. банка"],
  ["signatureLabel", "Подпись исполнителя (например «Сдал»)"], ["currency", "Валюта в акте"],
];

export default async function AdminPage() {
  await requireUser(["ADMIN"]);
  const [users, clients, warehouses, services, executor] = await Promise.all([
    prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }], include: { client: true } }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
    prisma.warehouse.findMany({ orderBy: { name: "asc" } }),
    prisma.service.findMany({ orderBy: { sortOrder: "asc" } }),
    getExecutor(),
  ]);
  const roleSelect = (def?: string) => (
    <select name="role" defaultValue={def ?? "OPERATOR"} className="input py-1">
      {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
  const clientSelect = (def?: string | null) => (
    <select name="clientId" defaultValue={def ?? ""} className="input py-1">
      <option value="">— клиент (для роли «Клиент») —</option>
      {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
  return (
    <div className="space-y-6">
      <h1 className="h1">Настройки</h1>

      <section className="card space-y-3">
        <h2 className="font-semibold">Пользователи</h2>
        <div className="space-y-2">
          {users.map((u) => (
            <form key={u.id} action={saveUser} className="grid items-center gap-2 border-b pb-2 sm:grid-cols-[8rem_1fr_9rem_1fr_9rem_auto_auto]">
              <input type="hidden" name="id" value={u.id} />
              <div className="font-mono text-sm">{u.login}</div>
              <input name="name" defaultValue={u.name} className="input py-1" />
              {roleSelect(u.role)}
              {clientSelect(u.clientId)}
              <input name="password" type="password" placeholder="новый пароль" className="input py-1" autoComplete="new-password" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} /> активен</label>
              <button className="btn-secondary py-1">Сохранить</button>
            </form>
          ))}
        </div>
        <form action={saveUser} className="grid items-center gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[8rem_1fr_9rem_1fr_9rem_auto]">
          <input name="login" placeholder="логин" required className="input py-1" autoCapitalize="none" />
          <input name="name" placeholder="имя" required className="input py-1" />
          {roleSelect()}
          {clientSelect()}
          <input name="password" type="password" placeholder="пароль" required className="input py-1" autoComplete="new-password" />
          <button className="btn-primary py-1">Добавить</button>
        </form>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Услуги и цены по умолчанию (для актов)</h2>
        {services.map((s) => (
          <form key={s.id} action={saveService} className="grid items-center gap-2 sm:grid-cols-[4rem_1fr_8rem_auto_auto]">
            <input type="hidden" name="id" value={s.id} />
            <input name="sortOrder" type="number" defaultValue={s.sortOrder} className="input py-1" title="порядок" />
            <input name="name" defaultValue={s.name} className="input py-1" />
            <input name="price" defaultValue={s.defaultPrice?.toString() ?? ""} placeholder="цена" className="input py-1" inputMode="decimal" />
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={s.active} /> в акте</label>
            <button className="btn-secondary py-1">Сохранить</button>
          </form>
        ))}
        <form action={saveService} className="grid items-center gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[4rem_1fr_8rem_auto]">
          <input name="sortOrder" type="number" defaultValue={services.length + 1} className="input py-1" />
          <input name="name" placeholder="новая услуга" required className="input py-1" />
          <input name="price" placeholder="цена" className="input py-1" inputMode="decimal" />
          <button className="btn-primary py-1">Добавить</button>
        </form>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Склады Wildberries</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {warehouses.map((w) => (
            <form key={w.id} action={saveWarehouse} className="flex items-center gap-2">
              <input type="hidden" name="id" value={w.id} />
              <input name="name" defaultValue={w.name} className="input py-1" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={w.active} /> вкл</label>
              <button className="btn-secondary py-1">OK</button>
            </form>
          ))}
        </div>
        <form action={saveWarehouse} className="flex gap-2">
          <input name="name" placeholder="Новый склад WB" required className="input py-1" />
          <button className="btn-primary py-1">Добавить</button>
        </form>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Реквизиты нашей компании (исполнитель в актах)</h2>
        <form action={saveExecutor} className="grid gap-2 sm:grid-cols-2">
          {EXEC_FIELDS.map(([k, l]) => (
            <div key={k}><label className="label">{l}</label><input name={k} defaultValue={(executor as Record<string, string | undefined>)[k] ?? ""} className="input py-1" /></div>
          ))}
          <div className="sm:col-span-2"><button className="btn-primary">Сохранить реквизиты</button></div>
        </form>
      </section>
    </div>
  );
}
