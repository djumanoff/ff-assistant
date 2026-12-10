"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, signSession } from "@/lib/session";

export async function login(_: unknown, fd: FormData) {
  const login = String(fd.get("login") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const u = await prisma.user.findUnique({ where: { login } });
  if (!u || !u.active || !(await bcrypt.compare(password, u.passwordHash))) {
    return { error: "Неверный логин или пароль" };
  }
  const token = await signSession({ uid: u.id, role: u.role, name: u.name, clientId: u.clientId });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
