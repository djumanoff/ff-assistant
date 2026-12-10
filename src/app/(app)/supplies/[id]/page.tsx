import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, getSupplyForUser, isStaff, isManager } from "@/lib/auth";
import { getSupplyState } from "@/lib/supply";
import { SupplyWorkspace } from "@/components/SupplyWorkspace";

export default async function SupplyPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  if (!(await getSupplyForUser(u, id))) notFound();
  const [state, warehouses] = await Promise.all([
    getSupplyState(id),
    prisma.warehouse.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!state) notFound();
  return <SupplyWorkspace initial={state} warehouses={warehouses} canEdit={isStaff(u)} isManager={isManager(u)} />;
}
