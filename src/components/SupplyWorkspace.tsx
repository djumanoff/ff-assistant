"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupplyState } from "@/lib/supply";
import { CameraScanner } from "./CameraScanner";

type Warehouse = { id: string; name: string };
type Feedback = { ok: boolean; text: string; at: number } | null;

const STATUS_LABEL: Record<string, string> = { DRAFT: "Создана", IN_PROGRESS: "Идёт сборка", PACKED: "Собрана", SHIPPED: "Отгружена" };

// Короткий звуковой сигнал: высокий — успех, низкий — ошибка
function beep(ok: boolean) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 1200 : 300;
    g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (ok ? 0.08 : 0.35));
    o.onended = () => ctx.close();
    navigator.vibrate?.(ok ? 40 : [80, 60, 80]);
  } catch {}
}

// Штрихкод коробки вида BOX-12 / КОР-12 / #12 переключает текущую коробку
const BOX_CODE = /^(?:BOX|КОР|KOR|#)[-\s]?(\d{1,5})$/i;

export function SupplyWorkspace({ initial, warehouses, canEdit, isManager }: {
  initial: SupplyState; warehouses: Warehouse[]; canEdit: boolean; isManager: boolean;
}) {
  const [state, setState] = useState(initial);
  const [boxId, setBoxId] = useState<string | null>(initial.boxes.at(-1)?.id ?? null);
  const [code, setCode] = useState("");
  const [mult, setMult] = useState(1);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [camera, setCamera] = useState(false);
  const [tab, setTab] = useState<"box" | "barcodes" | "warehouses">("box");
  const [busy, setBusy] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const stateRef = useRef(state);
  stateRef.current = state;
  const boxRef = useRef(boxId);
  boxRef.current = boxId;

  const box = state.boxes.find((b) => b.id === boxId) ?? null;
  const locked = state.status === "SHIPPED";
  const editable = canEdit && !locked;

  const call = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch(`/api/supplies/${initial.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ error: "Ошибка сервера" }));
    if (!res.ok) throw new Error(data.error ?? "Ошибка");
    setState(data.state);
    return data as { state: SupplyState; message?: string };
  }, [initial.id]);

  const focusScan = useCallback(() => {
    const a = document.activeElement as HTMLElement | null;
    if (a && a !== document.body && a !== scanRef.current && ["INPUT", "SELECT", "TEXTAREA"].includes(a.tagName)) return;
    scanRef.current?.focus({ preventScroll: true });
  }, []);

  const addBox = useCallback(async (num?: number, warehouseId?: string | null) => {
    const nums = stateRef.current.boxes.map((b) => b.number);
    const next = num ?? (nums.length ? Math.max(...nums) + 1 : 1);
    const currentWh = stateRef.current.boxes.find((b) => b.id === boxRef.current)?.warehouseId ?? null;
    const data = await call({ op: "addBox", number: next, warehouseId: warehouseId === undefined ? currentWh : warehouseId });
    const nb = data.state.boxes.find((b) => b.number === next);
    if (nb) setBoxId(nb.id);
    return nb;
  }, [call]);

  const submitCode = useCallback((raw: string) => {
    const value = raw.trim();
    if (!value) return;
    queue.current = queue.current.then(async () => {
      try {
        const m = value.match(BOX_CODE);
        if (m) {
          const n = Number(m[1]);
          const existing = stateRef.current.boxes.find((b) => b.number === n);
          if (existing) setBoxId(existing.id);
          else await addBox(n);
          setFeedback({ ok: true, text: `Коробка №${n}`, at: Date.now() });
          beep(true);
          return;
        }
        let target = boxRef.current;
        if (!target) {
          const nb = await addBox(1, null);
          target = nb?.id ?? null;
        }
        if (!target) throw new Error("Сначала добавьте коробку");
        const qty = mult > 0 ? mult : 1;
        const data = await call({ op: "scan", boxId: target, barcode: value, qty });
        const b = data.state.boxes.find((x) => x.id === target);
        const inBox = b?.items.find((i) => i.barcode === value)?.quantity ?? 0;
        const total = data.state.byBarcode.find((i) => i.barcode === value)?.quantity ?? 0;
        setFeedback({ ok: true, text: `${value} +${qty} · в коробке ${inBox} · всего ${total}`, at: Date.now() });
        beep(true);
      } catch (e) {
        setFeedback({ ok: false, text: e instanceof Error ? e.message : "Ошибка", at: Date.now() });
        beep(false);
      }
    });
  }, [addBox, call, mult]);

  // ТСД со встроенным сканером эмулирует клавиатуру. Если фокус потерян (не в поле ввода),
  // собираем быстро набранные символы и по Enter считаем это сканом.
  useEffect(() => {
    if (!editable) return;
    let buf = "";
    let lastAt = 0;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      const now = Date.now();
      if (now - lastAt > 100) buf = "";
      lastAt = now;
      if (e.key === "Enter" || e.key === "Tab") {
        if (buf.length >= 3) { e.preventDefault(); submitCode(buf); }
        buf = "";
      } else if (e.key.length === 1) {
        buf += e.key;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editable, submitCode]);

  useEffect(() => { focusScan(); }, [boxId, focusScan]);

  const run = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const d = await call(body);
      if (d.message) setFeedback({ ok: true, text: d.message, at: Date.now() });
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : "Ошибка", at: Date.now() });
      beep(false);
    } finally {
      setBusy(false);
    }
  };

  const editQty = (barcode: string, current: number) => {
    if (!box) return;
    const v = window.prompt(`Количество ${barcode} в коробке №${box.number}`, String(current));
    if (v === null) return;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) return;
    run({ op: "setQty", boxId: box.id, barcode, quantity: n });
  };

  const moveItem = (barcode: string, current: number) => {
    if (!box) return;
    const to = window.prompt(`Перенести ${barcode} из коробки №${box.number} в коробку №`);
    if (!to) return;
    const target = state.boxes.find((b) => b.number === Number(to));
    if (!target) { setFeedback({ ok: false, text: `Коробки №${to} нет`, at: Date.now() }); return; }
    const q = window.prompt(`Сколько штук перенести? (в коробке ${current})`, String(current));
    const n = Number(q);
    if (!q || !Number.isInteger(n) || n < 1) return;
    run({ op: "moveItem", fromBoxId: box.id, toBoxId: target.id, barcode, quantity: n });
  };

  const editProduct = (barcode: string, name: string | null, article: string | null) => {
    const n = window.prompt(`Название товара для ${barcode}`, name ?? "");
    if (n === null) return;
    const a = window.prompt(`Артикул для ${barcode} (необязательно)`, article ?? "");
    run({ op: "product", barcode, name: n.trim() || null, article: a?.trim() || null });
  };

  return (
    <div className="space-y-3" onClick={focusScan}>
      {/* Шапка */}
      <div className="card flex flex-wrap items-center gap-2">
        <div>
          <div className="text-lg font-semibold">Задание №{String(state.number).padStart(5, "0")}</div>
          <div className="text-sm text-slate-500">{state.clientName} · {state.operatorName}{state.wbNumber ? ` · WB ${state.wbNumber}` : ""}</div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="badge bg-slate-100">{STATUS_LABEL[state.status]}</span>
          <Link href={`/supplies/${state.id}/shipping`} className="btn-secondary">Лист отгрузки</Link>
          {canEdit && <Link href={`/acts/new?supplyId=${state.id}`} className="btn-secondary">Акт</Link>}
          {editable && state.status !== "PACKED" && state.total > 0 && (
            <button className="btn-secondary" onClick={() => run({ op: "status", status: "PACKED" })}>Собрана</button>
          )}
          {editable && state.status === "PACKED" && (
            <button className="btn-primary" onClick={() => {
              if (state.boxes.some((b) => !b.warehouseId) && !confirm("Не у всех коробок указан склад WB. Всё равно отгрузить?")) return;
              run({ op: "status", status: "SHIPPED" });
            }}>Отгружена</button>
          )}
          {locked && isManager && <button className="btn-secondary" onClick={() => run({ op: "status", status: "IN_PROGRESS" })}>Вернуть в работу</button>}
        </div>
      </div>

      {/* Коробки */}
      <div className="card space-y-3">
        <div className="flex items-center gap-2">
          <div className="font-medium">Коробки</div>
          <div className="ml-auto text-sm text-slate-500">Всего товаров: <b className="text-slate-900">{state.total}</b></div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.boxes.map((b) => (
            <button key={b.id} onClick={() => setBoxId(b.id)}
              className={`shrink-0 rounded-lg border px-3 py-2 text-left text-sm ${b.id === boxId ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white"}`}>
              <div className="font-semibold">№{b.number}</div>
              <div className={`text-xs ${b.id === boxId ? "text-indigo-100" : "text-slate-500"}`}>{b.warehouseName ?? "без склада"} · {b.total}</div>
            </button>
          ))}
          {editable && (
            <button onClick={() => addBox().catch((e) => setFeedback({ ok: false, text: e.message, at: Date.now() }))}
              className="shrink-0 rounded-lg border border-dashed border-slate-400 px-3 py-2 text-sm text-slate-600">+ Коробка</button>
          )}
        </div>
        {box && (
          <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end">
            <div>
              <label className="label">Номер</label>
              <input type="number" min={1} defaultValue={box.number} key={box.id + box.number} disabled={!editable}
                className="input w-24" onBlur={(e) => { const n = Number(e.target.value); if (n && n !== box.number) run({ op: "updateBox", boxId: box.id, number: n }); }} />
            </div>
            <div>
              <label className="label">Склад Wildberries для коробки №{box.number}</label>
              <select className="input" value={box.warehouseId ?? ""} disabled={!editable}
                onChange={(e) => run({ op: "updateBox", boxId: box.id, warehouseId: e.target.value || null })}>
                <option value="">— не выбран —</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            {editable && (
              <button className="btn-secondary text-red-600" disabled={busy}
                onClick={() => confirm(`Удалить пустую коробку №${box.number}?`) && run({ op: "deleteBox", boxId: box.id }).then(() => setBoxId(null))}>
                Удалить коробку
              </button>
            )}
          </div>
        )}
      </div>

      {/* Сканирование */}
      {editable && (
        <div className="card sticky top-12 z-10 space-y-2 border-indigo-200">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submitCode(code); setCode(""); }}>
            <input ref={scanRef} value={code} onChange={(e) => setCode(e.target.value)} autoFocus
              inputMode="none" autoComplete="off" autoCorrect="off" spellCheck={false}
              onKeyDown={(e) => { if (e.key === "Tab" && code) { e.preventDefault(); submitCode(code); setCode(""); } }}
              placeholder={box ? `Сканируйте в коробку №${box.number}` : "Сканируйте товар"}
              className="input flex-1 text-lg font-mono" />
            <button type="button" className="btn-primary" onClick={() => setCamera(true)} title="Камера">📷</button>
          </form>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-1">× <input type="number" min={1} value={mult}
              onChange={(e) => setMult(Math.max(1, Number(e.target.value) || 1))} className="input w-20 py-1" /></label>
            <button type="button" className="btn-secondary py-1" onClick={() => {
              const v = window.prompt("Введите штрихкод вручную"); if (v) submitCode(v);
            }}>Ввести вручную</button>
            <button type="button" className="btn-secondary py-1" disabled={busy} onClick={() => run({ op: "undo" })}>↶ Отменить скан</button>
            {mult > 1 && <span className="text-amber-700">Каждый скан добавит {mult} шт.</span>}
          </div>
          {feedback && (
            <div key={feedback.at} className={`rounded-lg px-3 py-2 font-mono text-sm ${feedback.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
              {feedback.text}
            </div>
          )}
        </div>
      )}
      {locked && <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Поставка отгружена. Изменения закрыты.</div>}

      {/* Таблицы */}
      <div className="card p-0">
        <div className="flex border-b text-sm">
          {([["box", box ? `Коробка №${box.number}` : "Коробка"], ["barcodes", "По штрихкодам"], ["warehouses", "По складам"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 px-3 py-2 ${tab === k ? "border-b-2 border-indigo-600 font-medium text-indigo-700" : "text-slate-500"}`}>{l}</button>
          ))}
        </div>
        <div className="overflow-x-auto p-2">
          {tab === "box" && (
            box ? (
              <table className="table">
                <thead><tr><th>Штрихкод</th><th>Товар</th><th className="text-right">Кол-во</th>{editable && <th />}</tr></thead>
                <tbody>
                  {box.items.map((i) => (
                    <tr key={i.barcode}>
                      <td className="font-mono">{i.barcode}</td>
                      <td><button className="text-left hover:underline" onClick={() => canEdit && editProduct(i.barcode, i.name, i.article)}>{i.name ?? <span className="text-slate-400">без названия</span>}</button></td>
                      <td className="text-right font-semibold">{i.quantity}</td>
                      {editable && (
                        <td className="whitespace-nowrap text-right">
                          <button className="px-1 text-indigo-700" onClick={() => editQty(i.barcode, i.quantity)}>изм.</button>
                          <button className="px-1 text-indigo-700" onClick={() => moveItem(i.barcode, i.quantity)}>перенести</button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {box.items.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-slate-500">Коробка пустая</td></tr>}
                </tbody>
                <tfoot><tr><td colSpan={2} className="font-medium">Итого в коробке</td><td className="text-right font-bold">{box.total}</td>{editable && <td />}</tr></tfoot>
              </table>
            ) : <div className="p-4 text-center text-sm text-slate-500">Добавьте коробку и начните сканировать</div>
          )}
          {tab === "barcodes" && (
            <table className="table">
              <thead><tr><th>Штрихкод</th><th>Товар</th><th>Коробки</th><th className="text-right">Всего</th></tr></thead>
              <tbody>
                {state.byBarcode.map((i) => (
                  <tr key={i.barcode}>
                    <td className="font-mono">{i.barcode}</td>
                    <td><button className="text-left hover:underline" onClick={() => canEdit && editProduct(i.barcode, i.name, i.article)}>{i.name ?? <span className="text-slate-400">без названия</span>}</button></td>
                    <td>{i.boxes.map((n) => `№${n}`).join(", ")}</td>
                    <td className="text-right font-semibold">{i.quantity}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={3} className="font-medium">Итого ({state.byBarcode.length} шк)</td><td className="text-right font-bold">{state.total}</td></tr></tfoot>
            </table>
          )}
          {tab === "warehouses" && (
            <div className="space-y-3">
              {state.byWarehouse.map((w) => (
                <div key={w.warehouseId ?? "none"}>
                  <div className="font-medium">{w.warehouseName} <span className="text-sm text-slate-500">· коробки {w.boxes.map((n) => `№${n}`).join(", ")} · {w.total} шт.</span></div>
                </div>
              ))}
              {state.byWarehouse.length === 0 && <div className="p-4 text-center text-sm text-slate-500">Нет коробок</div>}
            </div>
          )}
        </div>
      </div>

      {state.lastScans.length > 0 && (
        <details className="card text-sm">
          <summary className="cursor-pointer font-medium">Последние действия</summary>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {state.lastScans.map((l) => (
              <li key={l.id} className={l.undone ? "text-slate-400 line-through" : ""}>
                {new Date(l.at).toLocaleTimeString("ru-RU")} · {l.boxNumber ? `кор. №${l.boxNumber}` : "—"} · {l.barcode} · {l.delta > 0 ? "+" : ""}{l.delta}
              </li>
            ))}
          </ul>
        </details>
      )}

      {camera && <CameraScanner onCode={submitCode} onClose={() => { setCamera(false); }} />}
    </div>
  );
}
