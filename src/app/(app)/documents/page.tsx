import Link from "next/link";
import type { DocumentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, documentScope, clientScope, isStaff } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";

const TYPE_LABEL: Record<DocumentType, string> = { SHIPPING_LIST: "Лист отгрузки", ACT: "Акт" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ type?: string; clientId?: string; q?: string }> }) {
  const u = await requireUser();
  const { type, clientId, q } = await searchParams;
  const where: Prisma.DocumentWhereInput = { ...documentScope(u) };
  if (type && type in TYPE_LABEL) where.type = type as DocumentType;
  if (clientId) where.clientId = clientId;
  if (q) where.title = { contains: q, mode: "insensitive" };
  const [docs, clients] = await Promise.all([
    prisma.document.findMany({ where, orderBy: { createdAt: "desc" }, take: 300, include: { client: true, createdBy: true } }),
    isStaff(u) ? prisma.client.findMany({ where: clientScope(u), orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="h1">Документы</h1>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Поиск по названию" className="input min-w-0 flex-1" />
        <select name="type" defaultValue={type ?? ""} className="input w-auto">
          <option value="">Все типы</option>
          {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {clients.length > 0 && (
          <select name="clientId" defaultValue={clientId ?? ""} className="input w-auto">
            <option value="">Все клиенты</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <button className="btn-secondary">Показать</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Документ</th><th>Тип</th><th>Клиент</th><th>Создан</th><th>Скачать</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td><Link href={d.actId ? `/acts/${d.actId}` : `/documents/${d.id}`} className="text-indigo-700 hover:underline">{d.title}</Link></td>
                <td>{TYPE_LABEL[d.type]}</td><td>{d.client.name}</td>
                <td className="whitespace-nowrap">{fmtDateTime(d.createdAt)}</td>
                <td className="whitespace-nowrap space-x-2">
                  {(["xlsx", "pdf", "docx"] as const).map((f) => <a key={f} href={`/api/documents/${d.id}/${f}`} className="text-indigo-700">{f === "xlsx" ? "Excel" : f === "pdf" ? "PDF" : "Word"}</a>)}
                </td>
              </tr>
            ))}
            {docs.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Документов пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
