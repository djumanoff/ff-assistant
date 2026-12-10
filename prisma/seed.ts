import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_SERVICES, DEFAULT_EXECUTOR, EXECUTOR_SETTING_KEY, DEFAULT_WAREHOUSES } from "../src/lib/defaults";

const prisma = new PrismaClient();

async function main() {
  const login = process.env.ADMIN_LOGIN || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const existing = await prisma.user.findUnique({ where: { login } });
  if (!existing) {
    await prisma.user.create({
      data: { login, name: "Администратор", role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) },
    });
    console.log(`Создан администратор: ${login}`);
  }

  if ((await prisma.service.count()) === 0) {
    await prisma.service.createMany({
      data: DEFAULT_SERVICES.map((s, i) => ({ name: s.name, defaultPrice: s.price, sortOrder: i + 1 })),
    });
    console.log("Добавлены услуги по умолчанию");
  }

  await prisma.setting.upsert({
    where: { key: EXECUTOR_SETTING_KEY },
    update: {},
    create: { key: EXECUTOR_SETTING_KEY, value: DEFAULT_EXECUTOR },
  });

  if ((await prisma.warehouse.count()) === 0) {
    await prisma.warehouse.createMany({ data: DEFAULT_WAREHOUSES.map((name) => ({ name })) });
    console.log("Добавлены склады WB по умолчанию");
  }
}

main().finally(() => prisma.$disconnect());
