import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, actScope, isStaff } from "@/lib/auth";
import type { DocModel } from "@/lib/docs/model";
import { DocView } from "@/components/DocView";
import { ExportButtons } from "@/components/ExportButtons";
import { PrintButton } from "@/components/PrintButton";

export default async function ActPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const act = await prisma.act.findFirst({ where: { id, ...actScope(u) }, include: { documents: true, supply: true } });
  if (!act) notFound();
  const doc = act.documents[0];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/acts" className="text-sm text-indigo-700">← Акты</Link>
        {act.supply && <Link href={`/supplies/${act.supply.id}`} className="text-sm text-indigo-700">К поставке</Link>}
        <div className="ml-auto flex flex-wrap gap-2">
          {doc && <ExportButtons base={`/api/documents/${doc.id}`} />}
          <PrintButton />
          {isStaff(u) && <Link href={`/acts/${act.id}/edit`} className="btn-primary">Редактировать</Link>}
        </div>
      </div>
      {doc ? <DocView doc={doc.data as unknown as DocModel} /> : <div className="card">Документ не сформирован</div>}
    </div>
  );
}
