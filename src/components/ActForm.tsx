"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { saveAct } from "@/app/(app)/acts/actions";

type Row = { key: string; checked: boolean; name: string; price: string; qty: string; qtyTouched: boolean; custom: boolean };
type Client = { id: string; name: string; lines: string[] };

export type ActFormInitial = {
  id?: string;
  clientId: string;
  supplyId: string | null;
  taskNumber: string;
  operatorName: string;
  date: string; // yyyy-mm-dd
  rows: { checked: boolean; name: string; price: number | null; qty: number | null; custom?: boolean }[];
};

const num = (s: string) => { const n = Number(String(s).replace(",", ".").replace(/\s/g, "")); return Number.isFinite(n) ? n : 0; };
const money = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let seq = 0;
const k = () => `r${++seq}`;

export function ActForm({ initial, clients, executorName, executorLines, currency }: {
  initial: ActFormInitial; clients: Client[]; executorName: string; executorLines: string[]; currency: string;
}) {
  const [clientId, setClientId] = useState(initial.clientId);
  const [taskNumber, setTaskNumber] = useState(initial.taskNumber);
  const [operatorName, setOperatorName] = useState(initial.operatorName);
  const [date, setDate] = useState(initial.date);
  const [rows, setRows] = useState<Row[]>(() => initial.rows.map((r, i) => ({
    key: k(), checked: r.checked, name: r.name, price: r.price == null ? "" : String(r.price),
    qty: r.qty == null ? "" : String(r.qty), qtyTouched: i > 0 && r.qty != null && initial.id != null, custom: !!r.custom,
  })));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const client = clients.find((c) => c.id === clientId);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // Количество в первой строке автоматически переносится во все строки, где его не меняли вручную
  const setQty = (idx: number, value: string) => setRows((rs) => rs.map((r, i) => {
    if (i === idx) return { ...r, qty: value, qtyTouched: idx !== 0 };
    if (idx === 0 && !r.qtyTouched) return { ...r, qty: value };
    return r;
  }));

  const duplicate = (idx: number) => setRows((rs) => {
    const copy = { ...rs[idx], key: k(), checked: true, qtyTouched: true };
    return [...rs.slice(0, idx + 1), copy, ...rs.slice(idx + 1)];
  });
  const remove = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));
  const addCustom = () => setRows((rs) => [...rs, { key: k(), checked: true, name: "", price: "", qty: rs[0]?.qty ?? "", qtyTouched: true, custom: true }]);

  const total = useMemo(() => rows.filter((r) => r.checked).reduce((a, r) => a + Math.round(num(r.price) * num(r.qty) * 100) / 100, 0), [rows]);

  const submit = () => {
    setError(null);
    const lines = rows.filter((r) => r.checked).map((r) => ({ name: r.name.trim(), price: num(r.price), quantity: num(r.qty) }));
    if (lines.some((l) => !l.name)) { setError("У отмеченной услуги нет названия"); return; }
    start(async () => {
      const res = await saveAct({ id: initial.id, clientId, supplyId: initial.supplyId, taskNumber, operatorName, date, lines });
      if (res?.error) setError(res.error);
    });
  };

  return (
    <div className="space-y-3">
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="label">Контрагент</label>
          <select className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">— выберите —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div><label className="label">Оператор</label><input className="input" value={operatorName} onChange={(e) => setOperatorName(e.target.value)} /></div>
        <div><label className="label">Номер задания</label><input className="input" value={taskNumber} onChange={(e) => setTaskNumber(e.target.value)} /></div>
        <div><label className="label">Дата</label><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>

      <div className="card overflow-x-auto p-2">
        <table className="table min-w-[640px]">
          <thead>
            <tr>
              <th className="w-8"></th><th>Услуга</th><th className="w-28 text-right">Цена, {currency}</th>
              <th className="w-28 text-right">Кол-во</th><th className="w-32 text-right">Сумма</th><th className="w-20"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const sum = num(r.price) * num(r.qty);
              return (
                <tr key={r.key} className={r.checked ? "" : "text-slate-400"}>
                  <td><input type="checkbox" className="h-5 w-5" checked={r.checked} onChange={(e) => update(r.key, { checked: e.target.checked })} /></td>
                  <td>
                    {r.custom
                      ? <input className="input py-1" value={r.name} placeholder="Название услуги" onChange={(e) => update(r.key, { name: e.target.value })} />
                      : <span className="cursor-pointer" onClick={() => update(r.key, { checked: !r.checked })}>{r.name}</span>}
                    {i === 0 && <div className="text-xs text-slate-400">кол-во отсюда подставляется во все строки</div>}
                  </td>
                  <td><input inputMode="decimal" className="input py-1 text-right" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} /></td>
                  <td><input inputMode="decimal" className={`input py-1 text-right ${i === 0 ? "border-indigo-400" : ""}`} value={r.qty} onChange={(e) => setQty(i, e.target.value)} /></td>
                  <td className="text-right font-medium">{r.checked ? money(sum) : "—"}</td>
                  <td className="whitespace-nowrap text-right">
                    <button type="button" title="Добавить ещё раз" className="px-1 text-indigo-700" onClick={() => duplicate(i)}>⧉</button>
                    {(r.custom || rows.filter((x) => x.name === r.name).length > 1) && (
                      <button type="button" title="Удалить строку" className="px-1 text-red-600" onClick={() => remove(r.key)}>✕</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td></td>
              <td><button type="button" className="text-sm text-indigo-700" onClick={addCustom}>+ Другая услуга</button></td>
              <td colSpan={2} className="text-right font-semibold">Итого:</td>
              <td className="text-right text-base font-bold">{money(total)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card text-sm">
          <div className="font-semibold">Исполнитель: {executorName}</div>
          {executorLines.map((l) => <div key={l} className="text-xs text-slate-600">{l}</div>)}
        </div>
        <div className="card text-sm">
          <div className="flex items-center font-semibold">
            Заказчик: {client?.name ?? "—"}
            {client && <Link href={`/clients/${client.id}`} target="_blank" className="ml-auto text-xs font-normal text-indigo-700">изменить реквизиты</Link>}
          </div>
          {client?.lines.map((l) => <div key={l} className="text-xs text-slate-600">{l}</div>)}
          {client && client.lines.length === 0 && <div className="text-xs text-amber-700">Реквизиты клиента не заполнены</div>}
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending} onClick={submit}>{pending ? "Сохранение…" : "Сохранить акт"}</button>
      </div>
    </div>
  );
}
