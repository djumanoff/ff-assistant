import "server-only";
import { prisma } from "./db";

export type BoxState = {
  id: string;
  number: number;
  warehouseId: string | null;
  warehouseName: string | null;
  total: number;
  items: { barcode: string; quantity: number; name: string | null; article: string | null }[];
};

export type SupplyState = {
  id: string;
  number: number;
  status: string;
  clientId: string;
  clientName: string;
  operatorName: string;
  createdAt: string;
  wbNumber: string | null;
  boxes: BoxState[];
  byBarcode: { barcode: string; name: string | null; article: string | null; quantity: number; boxes: number[] }[];
  byWarehouse: { warehouseId: string | null; warehouseName: string; boxes: number[]; total: number;
    items: { barcode: string; name: string | null; article: string | null; quantity: number }[] }[];
  total: number;
  lastScans: { id: string; barcode: string; delta: number; boxNumber: number | null; at: string; undone: boolean }[];
};

export async function getSupplyState(id: string): Promise<SupplyState | null> {
  const s = await prisma.supply.findUnique({
    where: { id },
    include: {
      client: true,
      operator: true,
      boxes: { orderBy: { number: "asc" }, include: { warehouse: true, items: { orderBy: { barcode: "asc" } } } },
      scanLogs: { orderBy: { createdAt: "desc" }, take: 15, include: { box: true } },
    },
  });
  if (!s) return null;
  const barcodes = [...new Set(s.boxes.flatMap((b) => b.items.map((i) => i.barcode)))];
  const products = await prisma.product.findMany({ where: { clientId: s.clientId, barcode: { in: barcodes } } });
  const pmap = new Map(products.map((p) => [p.barcode, p]));

  const boxes: BoxState[] = s.boxes.map((b) => ({
    id: b.id,
    number: b.number,
    warehouseId: b.warehouseId,
    warehouseName: b.warehouse?.name ?? null,
    total: b.items.reduce((a, i) => a + i.quantity, 0),
    items: b.items.filter((i) => i.quantity > 0).map((i) => ({
      barcode: i.barcode, quantity: i.quantity,
      name: pmap.get(i.barcode)?.name ?? null, article: pmap.get(i.barcode)?.article ?? null,
    })),
  }));

  const bc = new Map<string, SupplyState["byBarcode"][number]>();
  for (const b of boxes) for (const i of b.items) {
    const e = bc.get(i.barcode) ?? { barcode: i.barcode, name: i.name, article: i.article, quantity: 0, boxes: [] };
    e.quantity += i.quantity;
    if (!e.boxes.includes(b.number)) e.boxes.push(b.number);
    bc.set(i.barcode, e);
  }

  const wh = new Map<string, SupplyState["byWarehouse"][number]>();
  for (const b of boxes) {
    const key = b.warehouseId ?? "none";
    const e = wh.get(key) ?? { warehouseId: b.warehouseId, warehouseName: b.warehouseName ?? "Склад не указан", boxes: [], total: 0, items: [] };
    e.boxes.push(b.number);
    e.total += b.total;
    for (const i of b.items) {
      const it = e.items.find((x) => x.barcode === i.barcode);
      if (it) it.quantity += i.quantity;
      else e.items.push({ barcode: i.barcode, name: i.name, article: i.article, quantity: i.quantity });
    }
    wh.set(key, e);
  }

  return {
    id: s.id,
    number: s.number,
    status: s.status,
    clientId: s.clientId,
    clientName: s.client.name,
    operatorName: s.operator.name,
    createdAt: s.createdAt.toISOString(),
    wbNumber: s.wbNumber,
    boxes,
    byBarcode: [...bc.values()].sort((a, b) => a.barcode.localeCompare(b.barcode)),
    byWarehouse: [...wh.values()].sort((a, b) => a.warehouseName.localeCompare(b.warehouseName, "ru")),
    total: boxes.reduce((a, b) => a + b.total, 0),
    lastScans: s.scanLogs.map((l) => ({
      id: l.id, barcode: l.barcode, delta: l.delta, boxNumber: l.box?.number ?? null,
      at: l.createdAt.toISOString(), undone: l.undone,
    })),
  };
}

/** Нормализация штрихкода со сканера: убираем пробелы и управляющие символы (GS1 и т.п.) */
export function normalizeBarcode(raw: string) {
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}
