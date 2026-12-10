"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, STAFF } from "@/lib/auth";
import { clientDataFromForm } from "@/lib/clientFields";

export async function saveClient(_: unknown, fd: FormData) {
  await requireUser(STAFF);
  const id = String(fd.get("id") ?? "");
  const data = clientDataFromForm(fd);
  if (!data.name) return { error: "Укажите название контрагента" };
  const returnTo = String(fd.get("returnTo") ?? "");
  let clientId = id;
  if (id) {
    await prisma.client.update({ where: { id }, data });
  } else {
    clientId = (await prisma.client.create({ data })).id;
  }
  revalidatePath("/clients");
  if (returnTo === "supply") redirect(`/supplies/new?clientId=${clientId}`);
  redirect(`/clients/${clientId}?saved=1`);
}
