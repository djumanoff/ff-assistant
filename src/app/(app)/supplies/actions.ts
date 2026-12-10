"use server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, STAFF, isManager } from "@/lib/auth";

export async function createSupply(fd: FormData) {
  const u = await requireUser(STAFF);
  const clientId = String(fd.get("clientId") ?? "");
  if (!clientId) redirect("/supplies/new?error=client");
  const operatorId = isManager(u) && fd.get("operatorId") ? String(fd.get("operatorId")) : u.id;
  const wbNumber = String(fd.get("wbNumber") ?? "").trim() || null;
  const comment = String(fd.get("comment") ?? "").trim() || null;
  const s = await prisma.supply.create({ data: { clientId, operatorId, wbNumber, comment } });
  redirect(`/supplies/${s.id}`);
}
