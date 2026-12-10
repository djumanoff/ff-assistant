import "server-only";
import { prisma } from "./db";
import { DEFAULT_EXECUTOR, EXECUTOR_SETTING_KEY, type Requisites } from "./defaults";

export type Executor = Requisites & { currency?: string };

export async function getExecutor(): Promise<Executor> {
  const s = await prisma.setting.findUnique({ where: { key: EXECUTOR_SETTING_KEY } });
  return { currency: "руб.", ...DEFAULT_EXECUTOR, ...((s?.value as Executor) ?? {}) };
}
