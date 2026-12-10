import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser, getSupplyForUser, isStaff, STAFF } from "@/lib/auth";
import { getSupplyState } from "@/lib/supply";
import { buildShippingList } from "@/lib/docs/builders";
import { saveShippingListDocument } from "@/lib/documents";
import { DocView } from "@/components/DocView";
import { ExportButtons } from "@/components/ExportButtons";
import { PrintButton } from "@/components/PrintButton";

async function saveDoc(fd: FormData) {
  "use server";
  const u = await requireUser(STAFF);
  const id = String(fd.get("id"));
  if (!(await getSupplyForUser(u, id))) notFound();
  const d = await saveShippingListDocument(id, u.id);
  redirect(`/documents/${d.id}`);
}

export default async function ShippingPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  if (!(await getSupplyForUser(u, id))) notFound();
  const state = await getSupplyState(id);
  if (!state) notFound();
  const doc = buildShippingList(state);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/supplies/${id}`} className="text-sm text-indigo-700">← К поставке</Link>
        <div className="ml-auto flex flex-wrap gap-2">
          <ExportButtons base={`/api/supplies/${id}/shipping`} />
          <PrintButton />
          {isStaff(u) && (
            <form action={saveDoc}><input type="hidden" name="id" value={id} /><button className="btn-primary">Сохранить в документы</button></form>
          )}
        </div>
      </div>
      {state.boxes.some((b) => !b.warehouseId) && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 print:hidden">Внимание: не у всех коробок указан склад WB.</div>
      )}
      <DocView doc={doc} />
    </div>
  );
}
