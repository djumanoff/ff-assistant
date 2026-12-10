import { describe, expect, it } from "vitest";
import { buildAct, buildShippingList } from "../docs/builders";
import { DEFAULT_EXECUTOR } from "../defaults";
import type { SupplyState } from "../supply";

describe("buildAct", () => {
  it("строит таблицу услуг с итогом и реквизитами сторон", () => {
    const doc = buildAct({
      number: 7, date: "2026-12-10T10:00:00Z", taskNumber: "00012", operatorName: "Петров",
      clientSnapshot: { name: "ИП Иванов", inn: "7712" }, executorSnapshot: DEFAULT_EXECUTOR,
      lines: [{ name: "Приём товара", price: 4, quantity: 100, sum: 400 }, { name: "Короб", price: 180, quantity: 3, sum: 540 }],
      total: 940,
    });
    expect(doc.title).toBe("Акт выполненных работ №00007 от 10.12.2026");
    expect(doc.meta.map((m) => m[0])).toEqual(["Контрагент", "Оператор", "Номер задания", "Дата"]);
    const table = doc.sections.find((s) => s.kind === "table");
    expect(table && table.kind === "table" && table.footer?.[4]).toBe(940);
    const parties = doc.sections.find((s) => s.kind === "parties");
    expect(parties && parties.kind === "parties" && parties.blocks[0].title).toContain("КРЕАТИВ ВЕЙВ БИШКЕК");
  });
});

describe("buildShippingList", () => {
  it("группирует коробки по складам", () => {
    const s: SupplyState = {
      id: "s", number: 3, status: "PACKED", clientId: "c", clientName: "Клиент", operatorName: "Оп", createdAt: "", wbNumber: null,
      boxes: [
        { id: "b1", number: 1, warehouseId: "w1", warehouseName: "Коледино", total: 5, items: [{ barcode: "111", quantity: 5, name: null, article: null }] },
        { id: "b2", number: 2, warehouseId: "w2", warehouseName: "Казань", total: 2, items: [{ barcode: "111", quantity: 2, name: null, article: null }] },
      ],
      byBarcode: [{ barcode: "111", name: null, article: null, quantity: 7, boxes: [1, 2] }],
      byWarehouse: [
        { warehouseId: "w2", warehouseName: "Казань", boxes: [2], total: 2, items: [] },
        { warehouseId: "w1", warehouseName: "Коледино", boxes: [1], total: 5, items: [] },
      ],
      total: 7, lastScans: [],
    };
    const doc = buildShippingList(s, new Date("2026-12-10T10:00:00Z"));
    const headings = doc.sections.filter((x) => x.kind === "heading").map((x) => x.kind === "heading" && x.text);
    expect(headings).toEqual(["Сводка по складам Wildberries", "Склад: Казань", "Склад: Коледино", "Итого по штрихкодам"]);
  });
});
