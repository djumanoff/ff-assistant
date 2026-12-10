"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, STAFF, actScope, getSupplyForUser } from "@/lib/auth";
import { getExecutor } from "@/lib/settings";
import { buildAct, type ClientRequisites } from "@/lib/docs/builders";

const Payload = z.object({
  id: z.string().optional(),
  clientId: z.string().min(1, "Выберите контрагента"),
  supplyId: z.string().nullable(),
  taskNumber: z.string().trim().min(1, "Укажите номер задания"),
  operatorName: z.string().trim().min(1, "Укажите оператора"),
  date: z.string().min(1),
  lines: z.array(z.object({
    name: z.string().trim().min(1),
    price: z.number().min(0),
    quantity: z.number().min(0),
  })).min(1, "Отметьте хотя бы одну услугу"),
});

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function saveAct(raw: unknown): Promise<{ error: string } | undefined> {
  const u = await requireUser(STAFF);
  const parsed = Payload.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Проверьте данные" };
  const p = parsed.data;
  if (p.id && !(await prisma.act.findFirst({ where: { id: p.id, ...actScope(u) } }))) return { error: "Акт не найден" };
  if (p.supplyId && !(await getSupplyForUser(u, p.supplyId))) return { error: "Поставка не найдена" };

  const client = await prisma.client.findUnique({ where: { id: p.clientId } });
  if (!client) return { error: "Контрагент не найден" };
  const executor = await getExecutor();
  const { id: _cid, createdAt: _c, updatedAt: _u, notes: _n, ...clientSnapshot } = client;
  void _cid; void _c; void _u; void _n;

  const lines = p.lines.map((l, i) => ({ ...l, sum: round2(l.price * l.quantity), sortOrder: i }));
  const total = round2(lines.reduce((a, l) => a + l.sum, 0));
  const date = new Date(p.date);

  const data = {
    clientId: p.clientId, supplyId: p.supplyId, taskNumber: p.taskNumber, operatorName: p.operatorName, date, total,
    clientSnapshot: clientSnapshot as Prisma.InputJsonValue, executorSnapshot: executor as Prisma.InputJsonValue,
  };

  const act = await prisma.$transaction(async (tx) => {
    const a = p.id
      ? await tx.act.update({ where: { id: p.id }, data: { ...data, lines: { deleteMany: {}, create: lines } } })
      : await tx.act.create({ data: { ...data, createdById: u.id, lines: { create: lines } } });
    const doc = buildAct({
      number: a.number, date, taskNumber: p.taskNumber, operatorName: p.operatorName,
      clientSnapshot: clientSnapshot as ClientRequisites, executorSnapshot: executor, lines, total,
    });
    const docData = { type: "ACT" as const, title: doc.title, clientId: p.clientId, supplyId: p.supplyId, data: doc as unknown as Prisma.InputJsonValue };
    const existing = await tx.document.findFirst({ where: { actId: a.id } });
    if (existing) await tx.document.update({ where: { id: existing.id }, data: docData });
    else await tx.document.create({ data: { ...docData, actId: a.id, createdById: u.id } });
    return a;
  });
  redirect(`/acts/${act.id}`);
}
