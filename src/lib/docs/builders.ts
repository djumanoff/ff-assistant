import type { SupplyState } from "../supply";
import type { Requisites } from "../defaults";
import type { DocModel, Cell } from "./model";

const ru = (d: Date | string) => new Date(d).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
const pad = (n: number) => String(n).padStart(5, "0");

export function buildShippingList(s: SupplyState, createdAt = new Date()): DocModel {
  const boxCount = s.boxes.filter((b) => b.total > 0).length;
  const sections: DocModel["sections"] = [];

  sections.push({ kind: "heading", text: "Сводка по складам Wildberries" });
  sections.push({
    kind: "table",
    columns: [{ header: "Склад WB", width: 30 }, { header: "Коробки", width: 40 }, { header: "Кол-во коробок", width: 15, align: "right" }, { header: "Товаров, шт.", width: 15, align: "right" }],
    rows: s.byWarehouse.map((w) => [w.warehouseName, w.boxes.map((n) => `№${n}`).join(", "), w.boxes.length, w.total]),
    footer: ["Итого", "", s.boxes.length, s.total],
  });

  for (const w of s.byWarehouse) {
    sections.push({ kind: "heading", text: `Склад: ${w.warehouseName}` });
    const rows: Cell[][] = [];
    const boldRows: number[] = [];
    for (const n of w.boxes) {
      const b = s.boxes.find((x) => x.number === n)!;
      b.items.forEach((i, idx) => rows.push([idx === 0 ? `№${b.number}` : "", i.barcode, i.name ?? "", i.article ?? "", i.quantity]));
      if (b.items.length === 0) rows.push([`№${b.number}`, "", "пустая", "", 0]);
      boldRows.push(rows.length);
      rows.push(["", "", `Итого в коробке №${b.number}`, "", b.total]);
    }
    sections.push({
      kind: "table",
      columns: [{ header: "Коробка", width: 12 }, { header: "Штрихкод", width: 22 }, { header: "Товар", width: 36 }, { header: "Артикул", width: 16 }, { header: "Кол-во", width: 14, align: "right" }],
      rows, boldRows,
      footer: ["", "", `Итого на склад ${w.warehouseName}`, "", w.total],
    });
  }

  sections.push({ kind: "heading", text: "Итого по штрихкодам" });
  sections.push({
    kind: "table",
    columns: [{ header: "Штрихкод", width: 25 }, { header: "Товар", width: 35 }, { header: "Коробки", width: 25 }, { header: "Всего", width: 15, align: "right" }],
    rows: s.byBarcode.map((i) => [i.barcode, i.name ?? "", i.boxes.map((n) => `№${n}`).join(", "), i.quantity]),
    footer: ["Итого", "", "", s.total],
  });

  return {
    fileName: `Лист_отгрузки_${pad(s.number)}`,
    title: `Лист отгрузки по заданию №${pad(s.number)}`,
    meta: [
      ["Клиент", s.clientName],
      ["Оператор", s.operatorName],
      ["Дата", ru(createdAt)],
      ...(s.wbNumber ? ([["№ поставки WB", s.wbNumber]] as [string, string][]) : []),
      ["Коробок", String(boxCount)],
      ["Товаров всего, шт.", String(s.total)],
    ],
    sections,
  };
}

export type ClientRequisites = {
  name: string; legalName?: string | null; inn?: string | null; kpp?: string | null; ogrn?: string | null;
  legalAddress?: string | null; actualAddress?: string | null; bankName?: string | null; bik?: string | null; account?: string | null;
  corrAccount?: string | null; director?: string | null; phone?: string | null; email?: string | null;
};

export function executorLines(e: Requisites): string[] {
  return [
    e.legalAddress && `Юридический адрес: ${e.legalAddress}`,
    e.innKpp && `ИНН/КПП: ${e.innKpp}`,
    e.account && `Расчётный счёт: ${e.account}`,
    e.corrAccount && `Кор. счёт: ${e.corrAccount}`,
    e.bank && `Банк: ${e.bank}`,
    e.swift && `SWIFT: ${e.swift}`,
    e.bik && `БИК: ${e.bik}`,
    e.corrBank && `Корр. банк: ${e.corrBank}`,
    e.corrBankBik && `БИК: ${e.corrBankBik}`,
    e.corrBankAccount && `К/с: ${e.corrBankAccount}`,
    e.corrBankSwift && `SWIFT код: ${e.corrBankSwift}`,
  ].filter(Boolean) as string[];
}

export function clientLines(c: ClientRequisites): string[] {
  return [
    c.legalName && c.legalName !== c.name ? c.legalName : null,
    c.legalAddress && `Юридический адрес: ${c.legalAddress}`,
    c.actualAddress && `Фактический адрес: ${c.actualAddress}`,
    (c.inn || c.kpp) && `ИНН/КПП: ${[c.inn, c.kpp].filter(Boolean).join("/")}`,
    c.ogrn && `ОГРН: ${c.ogrn}`,
    c.account && `Расчётный счёт: ${c.account}`,
    c.corrAccount && `Кор. счёт: ${c.corrAccount}`,
    c.bankName && `Банк: ${c.bankName}`,
    c.bik && `БИК: ${c.bik}`,
    c.director && `Руководитель: ${c.director}`,
    c.phone && `Тел.: ${c.phone}`,
    c.email && `Email: ${c.email}`,
  ].filter(Boolean) as string[];
}

export type ActForDoc = {
  number: number; date: Date | string; taskNumber: string; operatorName: string;
  clientSnapshot: ClientRequisites; executorSnapshot: Requisites & { currency?: string };
  lines: { name: string; price: number; quantity: number; sum: number }[]; total: number;
};

export function buildAct(a: ActForDoc): DocModel {
  const cur = a.executorSnapshot.currency || "руб.";
  return {
    fileName: `Акт_${pad(a.number)}`,
    title: `Акт выполненных работ №${pad(a.number)} от ${ru(a.date)}`,
    meta: [
      ["Контрагент", a.clientSnapshot.name],
      ["Оператор", a.operatorName],
      ["Номер задания", a.taskNumber],
      ["Дата", ru(a.date)],
    ],
    sections: [
      {
        kind: "table",
        columns: [
          { header: "№", width: 6, align: "center" }, { header: "Услуга", width: 40 },
          { header: `Цена, ${cur}`, width: 17, align: "right", money: true }, { header: "Кол-во", width: 15, align: "right" },
          { header: `Сумма, ${cur}`, width: 22, align: "right", money: true },
        ],
        rows: a.lines.map((l, i) => [i + 1, l.name, l.price, l.quantity, l.sum]),
        footer: ["", "Итого", "", "", a.total],
      },
      { kind: "text", text: `Итого по акту: ${money(a.total)} ${cur}`, bold: true },
      { kind: "text", text: "Вышеперечисленные услуги выполнены полностью и в срок. Заказчик претензий по объёму, качеству и срокам оказания услуг не имеет." },
      {
        kind: "parties",
        blocks: [
          { title: `Исполнитель: ${a.executorSnapshot.name}`, lines: executorLines(a.executorSnapshot), sign: a.executorSnapshot.signatureLabel || "Сдал" },
          { title: `Заказчик: ${a.clientSnapshot.name}`, lines: clientLines(a.clientSnapshot), sign: "Принял" },
        ],
      },
    ],
  };
}

const money = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
