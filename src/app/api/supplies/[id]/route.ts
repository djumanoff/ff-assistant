import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUser, getSupplyForUser, isStaff, isManager } from "@/lib/auth";
import { getSupplyState, normalizeBarcode } from "@/lib/supply";
import { saveShippingListDocument } from "@/lib/documents";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  const { id } = await params;
  if (!(await getSupplyForUser(u, id))) return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  return NextResponse.json(await getSupplyState(id));
}

const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("scan"), boxId: z.string(), barcode: z.string().min(1), qty: z.number().int().min(1).max(100000).default(1) }),
  z.object({ op: z.literal("setQty"), boxId: z.string(), barcode: z.string(), quantity: z.number().int().min(0).max(1000000) }),
  z.object({ op: z.literal("undo") }),
  z.object({ op: z.literal("addBox"), number: z.number().int().min(1).max(100000), warehouseId: z.string().nullable() }),
  z.object({ op: z.literal("updateBox"), boxId: z.string(), number: z.number().int().min(1).optional(), warehouseId: z.string().nullable().optional() }),
  z.object({ op: z.literal("deleteBox"), boxId: z.string() }),
  z.object({ op: z.literal("moveItem"), fromBoxId: z.string(), toBoxId: z.string(), barcode: z.string(), quantity: z.number().int().min(1) }),
  z.object({ op: z.literal("product"), barcode: z.string(), name: z.string().nullable(), article: z.string().nullable() }),
  z.object({ op: z.literal("status"), status: z.enum(["DRAFT", "IN_PROGRESS", "PACKED", "SHIPPED"]) }),
  z.object({ op: z.literal("meta"), wbNumber: z.string().nullable(), comment: z.string().nullable().optional() }),
]);

class ApiError extends Error {}

export async function POST(req: Request, { params }: Ctx) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  if (!isStaff(u)) return NextResponse.json({ error: "Нет прав" }, { status: 403 });
  const { id } = await params;
  const supply = await getSupplyForUser(u, id);
  if (!supply) return NextResponse.json({ error: "Не найдено" }, { status: 404 });

  const parsed = Op.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Неверный запрос" }, { status: 400 });
  const body = parsed.data;

  if (supply.status === "SHIPPED" && !(body.op === "status" && isManager(u)) && body.op !== "product") {
    return NextResponse.json({ error: "Поставка отгружена, изменения закрыты. Менеджер может вернуть её в работу." }, { status: 409 });
  }

  const box = async (boxId: string) => {
    const b = await prisma.box.findFirst({ where: { id: boxId, supplyId: id } });
    if (!b) throw new ApiError("Коробка не найдена");
    return b;
  };

  let message: string | undefined;
  try {
    switch (body.op) {
      case "scan": {
        const barcode = normalizeBarcode(body.barcode);
        if (!barcode) throw new ApiError("Пустой штрихкод");
        const b = await box(body.boxId);
        await prisma.$transaction([
          prisma.boxItem.upsert({
            where: { boxId_barcode: { boxId: b.id, barcode } },
            create: { boxId: b.id, barcode, quantity: body.qty },
            update: { quantity: { increment: body.qty } },
          }),
          prisma.scanLog.create({ data: { supplyId: id, boxId: b.id, barcode, delta: body.qty, userId: u.id } }),
          prisma.product.upsert({
            where: { clientId_barcode: { clientId: supply.clientId, barcode } },
            create: { clientId: supply.clientId, barcode },
            update: {},
          }),
          ...(supply.status === "DRAFT" ? [prisma.supply.update({ where: { id }, data: { status: "IN_PROGRESS" } })] : []),
        ]);
        break;
      }
      case "setQty": {
        const b = await box(body.boxId);
        const cur = await prisma.boxItem.findUnique({ where: { boxId_barcode: { boxId: b.id, barcode: body.barcode } } });
        const delta = body.quantity - (cur?.quantity ?? 0);
        if (delta !== 0) {
          await prisma.$transaction([
            body.quantity === 0
              ? prisma.boxItem.deleteMany({ where: { boxId: b.id, barcode: body.barcode } })
              : prisma.boxItem.upsert({
                  where: { boxId_barcode: { boxId: b.id, barcode: body.barcode } },
                  create: { boxId: b.id, barcode: body.barcode, quantity: body.quantity },
                  update: { quantity: body.quantity },
                }),
            prisma.scanLog.create({ data: { supplyId: id, boxId: b.id, barcode: body.barcode, delta, kind: "adjust", userId: u.id } }),
          ]);
        }
        break;
      }
      case "undo": {
        const last = await prisma.scanLog.findFirst({
          where: { supplyId: id, userId: u.id, undone: false, kind: "scan", boxId: { not: null } },
          orderBy: { createdAt: "desc" },
        });
        if (!last || !last.boxId) throw new ApiError("Нечего отменять");
        const item = await prisma.boxItem.findUnique({ where: { boxId_barcode: { boxId: last.boxId, barcode: last.barcode } } });
        const newQty = Math.max(0, (item?.quantity ?? 0) - last.delta);
        await prisma.$transaction([
          newQty === 0
            ? prisma.boxItem.deleteMany({ where: { boxId: last.boxId, barcode: last.barcode } })
            : prisma.boxItem.update({ where: { boxId_barcode: { boxId: last.boxId, barcode: last.barcode } }, data: { quantity: newQty } }),
          prisma.scanLog.update({ where: { id: last.id }, data: { undone: true } }),
        ]);
        message = `Отменено: ${last.barcode} ×${last.delta}`;
        break;
      }
      case "addBox": {
        const exists = await prisma.box.findUnique({ where: { supplyId_number: { supplyId: id, number: body.number } } });
        if (exists) throw new ApiError(`Коробка №${body.number} уже есть`);
        await prisma.box.create({ data: { supplyId: id, number: body.number, warehouseId: body.warehouseId } });
        break;
      }
      case "updateBox": {
        const b = await box(body.boxId);
        if (body.number && body.number !== b.number) {
          const exists = await prisma.box.findUnique({ where: { supplyId_number: { supplyId: id, number: body.number } } });
          if (exists) throw new ApiError(`Коробка №${body.number} уже есть`);
        }
        await prisma.box.update({
          where: { id: b.id },
          data: { number: body.number ?? undefined, warehouseId: body.warehouseId === undefined ? undefined : body.warehouseId },
        });
        break;
      }
      case "deleteBox": {
        const b = await box(body.boxId);
        const cnt = await prisma.boxItem.aggregate({ where: { boxId: b.id }, _sum: { quantity: true } });
        if ((cnt._sum.quantity ?? 0) > 0) throw new ApiError("В коробке есть товар. Сначала обнулите или перенесите его.");
        await prisma.box.delete({ where: { id: b.id } });
        break;
      }
      case "moveItem": {
        const from = await box(body.fromBoxId);
        const to = await box(body.toBoxId);
        const item = await prisma.boxItem.findUnique({ where: { boxId_barcode: { boxId: from.id, barcode: body.barcode } } });
        if (!item || item.quantity < body.quantity) throw new ApiError("Недостаточно товара в коробке");
        const rest = item.quantity - body.quantity;
        await prisma.$transaction([
          rest === 0
            ? prisma.boxItem.delete({ where: { id: item.id } })
            : prisma.boxItem.update({ where: { id: item.id }, data: { quantity: rest } }),
          prisma.boxItem.upsert({
            where: { boxId_barcode: { boxId: to.id, barcode: body.barcode } },
            create: { boxId: to.id, barcode: body.barcode, quantity: body.quantity },
            update: { quantity: { increment: body.quantity } },
          }),
          prisma.scanLog.create({ data: { supplyId: id, boxId: from.id, barcode: body.barcode, delta: -body.quantity, kind: "move", userId: u.id } }),
          prisma.scanLog.create({ data: { supplyId: id, boxId: to.id, barcode: body.barcode, delta: body.quantity, kind: "move", userId: u.id } }),
        ]);
        break;
      }
      case "product": {
        await prisma.product.upsert({
          where: { clientId_barcode: { clientId: supply.clientId, barcode: body.barcode } },
          create: { clientId: supply.clientId, barcode: body.barcode, name: body.name, article: body.article },
          update: { name: body.name, article: body.article },
        });
        break;
      }
      case "status": {
        if (body.status === "DRAFT" || (supply.status === "SHIPPED" && !isManager(u))) throw new ApiError("Нет прав на этот статус");
        await prisma.supply.update({ where: { id }, data: { status: body.status } });
        if (body.status === "SHIPPED" && supply.status !== "SHIPPED") {
          await saveShippingListDocument(id, u.id);
          message = "Поставка отгружена. Лист отгрузки сохранён в «Документы».";
        }
        break;
      }
      case "meta": {
        await prisma.supply.update({ where: { id }, data: { wbNumber: body.wbNumber, comment: body.comment ?? undefined } });
        break;
      }
    }
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  return NextResponse.json({ ok: true, message, state: await getSupplyState(id) });
}
