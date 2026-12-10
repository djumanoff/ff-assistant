import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUser, documentScope } from "@/lib/auth";
import type { DocModel } from "@/lib/docs/model";
import { FORMATS, renderDoc, type Format } from "@/lib/docs/render";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  const { id, format } = await params;
  if (!(format in FORMATS)) return NextResponse.json({ error: "Неизвестный формат" }, { status: 400 });
  const doc = await prisma.document.findFirst({ where: { id, ...documentScope(u) } });
  if (!doc) return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  return renderDoc(doc.data as unknown as DocModel, format as Format);
}
