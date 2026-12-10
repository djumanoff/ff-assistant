"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { EXECUTOR_SETTING_KEY } from "@/lib/defaults";

const admin = () => requireUser(["ADMIN"]);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = () => revalidatePath("/admin");

export async function saveUser(fd: FormData) {
  await admin();
  const id = str(fd, "id");
  const role = str(fd, "role") as Role;
  const clientId = role === "CLIENT" ? str(fd, "clientId") || null : null;
  const password = str(fd, "password");
  const base = { name: str(fd, "name"), role, clientId, active: fd.get("active") === "on" };
  if (id) {
    await prisma.user.update({ where: { id }, data: { ...base, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) } });
  } else {
    if (!password) return;
    await prisma.user.create({ data: { ...base, active: true, login: str(fd, "login"), passwordHash: await bcrypt.hash(password, 10) } });
  }
  done();
}

export async function saveWarehouse(fd: FormData) {
  await admin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) return;
  if (id) await prisma.warehouse.update({ where: { id }, data: { name, active: fd.get("active") === "on" } });
  else await prisma.warehouse.upsert({ where: { name }, create: { name }, update: { active: true } });
  done();
}

export async function saveService(fd: FormData) {
  await admin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) return;
  const priceRaw = str(fd, "price").replace(",", ".");
  const data = {
    name,
    defaultPrice: priceRaw === "" ? null : Number(priceRaw),
    sortOrder: Number(str(fd, "sortOrder")) || 0,
    active: id ? fd.get("active") === "on" : true,
  };
  if (id) await prisma.service.update({ where: { id }, data });
  else await prisma.service.create({ data });
  done();
}

export async function saveExecutor(fd: FormData) {
  await admin();
  const keys = ["name", "legalAddress", "innKpp", "account", "corrAccount", "bank", "swift", "bik", "corrBank", "corrBankBik", "corrBankAccount", "corrBankSwift", "signatureLabel", "currency"];
  const value = Object.fromEntries(keys.map((k) => [k, str(fd, k)]));
  await prisma.setting.upsert({ where: { key: EXECUTOR_SETTING_KEY }, create: { key: EXECUTOR_SETTING_KEY, value }, update: { value } });
  done();
}
