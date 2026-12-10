import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, documentScope } from "@/lib/auth";
import type { DocModel } from "@/lib/docs/model";
import { fmtDateTime } from "@/lib/format";
import { DocView } from "@/components/DocView";
import { ExportButtons } from "@/components/ExportButtons";
import { PrintButton } from "@/components/PrintButton";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const d = await prisma.document.findFirst({ where: { id, ...documentScope(u) }, include: { createdBy: true } });
  if (!d) notFound();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/documents" className="text-sm text-indigo-700">← Документы</Link>
        <span className="text-sm text-slate-500">Сохранён {fmtDateTime(d.createdAt)} · {d.createdBy.name}</span>
        <div className="ml-auto flex flex-wrap gap-2"><ExportButtons base={`/api/documents/${d.id}`} /><PrintButton /></div>
      </div>
      <DocView doc={d.data as unknown as DocModel} />
    </div>
  );
}
