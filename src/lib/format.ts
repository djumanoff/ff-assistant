import type { Role, SupplyStatus } from "@prisma/client";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Администратор",
  MANAGER: "Менеджер",
  OPERATOR: "Оператор",
  CLIENT: "Клиент",
};

export const STATUS_LABEL: Record<SupplyStatus, string> = {
  DRAFT: "Создана",
  IN_PROGRESS: "Идёт сборка",
  PACKED: "Собрана",
  SHIPPED: "Отгружена",
};

export const STATUS_COLOR: Record<SupplyStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-amber-100 text-amber-800",
  PACKED: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-green-100 text-green-800",
};

export function fmtDate(d: Date | string) {
  return new Date(d).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
}
export function fmtDateTime(d: Date | string) {
  return new Date(d).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short" });
}
export function fmtMoney(n: number | string | { toString(): string }) {
  const v = typeof n === "number" ? n : Number(n.toString());
  return v.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function fmtNum(n: number | string | { toString(): string }) {
  const v = typeof n === "number" ? n : Number(n.toString());
  return v.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

/** Номер задания для отображения */
export const taskNo = (n: number) => `${String(n).padStart(5, "0")}`;
