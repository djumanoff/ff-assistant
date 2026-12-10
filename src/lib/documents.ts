import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { getSupplyState } from "./supply";
import { buildShippingList } from "./docs/builders";

/** Сохраняет снимок листа отгрузки в «Документы» */
export async function saveShippingListDocument(supplyId: string, userId: string) {
  const state = await getSupplyState(supplyId);
  if (!state) throw new Error("Поставка не найдена");
  const doc = buildShippingList(state);
  return prisma.document.create({
    data: {
      type: "SHIPPING_LIST", title: doc.title, clientId: state.clientId, supplyId,
      data: doc as unknown as Prisma.InputJsonValue, createdById: userId,
    },
  });
}
