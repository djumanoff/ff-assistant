import { requireUser, STAFF } from "@/lib/auth";
import { ClientForm } from "@/components/ClientForm";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  await requireUser(STAFF);
  const { returnTo } = await searchParams;
  return (
    <div className="space-y-4">
      <h1 className="h1">Новый клиент</h1>
      <ClientForm returnTo={returnTo} />
    </div>
  );
}
