"use client";
import { useMemo, useState } from "react";

type C = { id: string; name: string; inn: string | null };

export function ClientPicker({ clients, defaultId }: { clients: C[]; defaultId?: string }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(defaultId ?? "");
  const list = useMemo(() => {
    const s = q.toLowerCase();
    return clients.filter((c) => !s || c.name.toLowerCase().includes(s) || (c.inn ?? "").includes(s));
  }, [q, clients]);
  const selected = clients.find((c) => c.id === sel);
  return (
    <div className="space-y-2">
      <input type="hidden" name="clientId" value={sel} />
      {selected && (
        <div className="flex items-center rounded-lg bg-indigo-50 px-3 py-2 text-sm">
          Выбран: <b className="ml-1">{selected.name}</b>
          <button type="button" className="ml-auto text-indigo-700" onClick={() => setSel("")}>Изменить</button>
        </div>
      )}
      {!selected && (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск клиента по названию или ИНН" className="input" />
          <div className="max-h-64 divide-y overflow-y-auto rounded-lg border border-slate-200">
            {list.map((c) => (
              <button type="button" key={c.id} onClick={() => setSel(c.id)} className="block w-full px-3 py-2 text-left hover:bg-slate-50">
                {c.name} {c.inn && <span className="text-xs text-slate-500">ИНН {c.inn}</span>}
              </button>
            ))}
            {list.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">Не найдено. Создайте нового клиента.</div>}
          </div>
        </>
      )}
    </div>
  );
}
