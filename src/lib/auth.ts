import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";

export type CurrentUser = { id: string; name: string; login: string; role: Role; clientId: string | null };

export async function getUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await verifySession(token);
  if (!s) return null;
  const u = await prisma.user.findUnique({ where: { id: s.uid } });
  if (!u || !u.active) return null;
  return { id: u.id, name: u.name, login: u.login, role: u.role, clientId: u.clientId };
}

export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const u = await getUser();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.role)) redirect("/");
  return u;
}

export const STAFF: Role[] = ["ADMIN", "MANAGER", "OPERATOR"];
export const MANAGERS: Role[] = ["ADMIN", "MANAGER"];

export const isStaff = (u: CurrentUser) => STAFF.includes(u.role);
export const isManager = (u: CurrentUser) => MANAGERS.includes(u.role);

/** Какие поставки видит пользователь */
export function supplyScope(u: CurrentUser): Prisma.SupplyWhereInput {
  if (isManager(u)) return {};
  if (u.role === "OPERATOR") return { operatorId: u.id };
  return { clientId: u.clientId ?? "__none__" };
}

/** Какие клиенты видны пользователю */
export function clientScope(u: CurrentUser): Prisma.ClientWhereInput {
  if (u.role === "CLIENT") return { id: u.clientId ?? "__none__" };
  return {};
}

/** Акты и документы: менеджер видит всё, оператор — по своим поставкам и созданные им, клиент — свои */
export function actScope(u: CurrentUser): Prisma.ActWhereInput {
  if (isManager(u)) return {};
  if (u.role === "OPERATOR") return { OR: [{ createdById: u.id }, { supply: { operatorId: u.id } }] };
  return { clientId: u.clientId ?? "__none__" };
}

export function documentScope(u: CurrentUser): Prisma.DocumentWhereInput {
  if (isManager(u)) return {};
  if (u.role === "OPERATOR") return { OR: [{ createdById: u.id }, { supply: { operatorId: u.id } }] };
  return { clientId: u.clientId ?? "__none__" };
}

export async function getSupplyForUser(u: CurrentUser, id: string) {
  return prisma.supply.findFirst({ where: { id, ...supplyScope(u) } });
}
