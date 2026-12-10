import { NextResponse } from "next/server";
import { getUser, getSupplyForUser } from "@/lib/auth";
import { getSupplyState } from "@/lib/supply";
import { buildShippingList } from "@/lib/docs/builders";
import { FORMATS, renderDoc, type Format } from "@/lib/docs/render";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  const { id, format } = await params;
  if (!(format in FORMATS)) return NextResponse.json({ error: "Неизвестный формат" }, { status: 400 });
  if (!(await getSupplyForUser(u, id))) return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  const state = await getSupplyState(id);
  return renderDoc(buildShippingList(state!), format as Format);
}
