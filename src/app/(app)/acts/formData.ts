import "server-only";
import { prisma } from "@/lib/db";
import { getExecutor } from "@/lib/settings";
import { clientLines, executorLines } from "@/lib/docs/builders";

export async function loadActFormDeps() {
  const [clients, services, executor] = await Promise.all([
    prisma.client.findMany({ orderBy: { name: "asc" } }),
    prisma.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getExecutor(),
  ]);
  return {
    clients: clients.map((c) => ({ id: c.id, name: c.name, lines: clientLines(c) })),
    services,
    executorName: executor.name,
    executorLines: executorLines(executor),
    currency: executor.currency || "руб.",
  };
}
