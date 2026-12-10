import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, STAFF } from "@/lib/auth";
import { ClientForm } from "@/components/ClientForm";
import { STATUS_LABEL, STATUS_COLOR, fmtDate, taskNo } from "@/lib/format";

export default async function ClientPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  await requireUser(STAFF);
  const { id } = await params;
  const { saved } = await searchParams;
  const client = await prisma.client.findUnique({
    where: { id },
    include: { supplies: { orderBy: { createdAt: "desc" }, take: 20 }, users: true },
  });
  if (!client) notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="h1">{client.name}</h1>
        <Link href={`/supplies/new?clientId=${client.id}`} className="btn-primary ml-auto">Новая поставка</Link>
      </div>
      {saved && <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Сохранено</div>}
      <ClientForm client={client} />
      <div className="card">
        <div className="mb-2 font-medium">Доступ клиента в приложение</div>
        {client.users.length ? (
          <ul className="text-sm">{client.users.map((u) => <li key={u.id}>{u.login} — {u.name}{u.active ? "" : " (отключён)"}</li>)}</ul>
        ) : <div className="text-sm text-slate-500">Логина пока нет. Администратор создаёт его в «Настройки → Пользователи».</div>}
      </div>
      <div className="card">
        <div className="mb-2 font-medium">Последние поставки</div>
        <ul className="divide-y text-sm">
          {client.supplies.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2">
              <Link className="text-indigo-700 hover:underline" href={`/supplies/${s.id}`}>Задание №{taskNo(s.number)}</Link>
              <span className="text-slate-500">{fmtDate(s.createdAt)}</span>
              <span className={`badge ml-auto ${STATUS_COLOR[s.status]}`}>{STATUS_LABEL[s.status]}</span>
            </li>
          ))}
          {client.supplies.length === 0 && <li className="py-2 text-slate-500">Нет поставок</li>}
        </ul>
      </div>
    </div>
  );
}
