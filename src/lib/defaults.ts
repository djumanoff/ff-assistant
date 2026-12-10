// Значения по умолчанию из спецификации (раздел 11). Редактируются в разделе «Настройки».

export const DEFAULT_SERVICES: { name: string; price: number | null }[] = [
  { name: "Приём товара", price: 4 },
  { name: "Укладка в короб", price: 2 },
  { name: "Маркировка ШК", price: 8 },
  { name: "Маркировка ЧЗ", price: 8 },
  { name: "ОТК", price: 22 },
  { name: "Чистка", price: 5 },
  { name: "Упаковка", price: 5 },
  { name: "Короб", price: 180 },
  { name: "Забор товара", price: 1000 },
  { name: "Проверка маркировки", price: 4 },
  { name: "Выезд", price: 2000 },
  { name: "Доставка до Москвы", price: null },
  { name: "Отгрузка на склад", price: null },
];

export type Requisites = {
  name: string;
  legalAddress?: string;
  innKpp?: string;
  account?: string;
  corrAccount?: string;
  bank?: string;
  swift?: string;
  bik?: string;
  corrBank?: string;
  corrBankBik?: string;
  corrBankAccount?: string;
  corrBankSwift?: string;
  signatureLabel?: string;
};

export const DEFAULT_EXECUTOR: Requisites = {
  name: 'ОсОО "КРЕАТИВ ВЕЙВ БИШКЕК"',
  legalAddress: "Кыргызская Республика, г. Бишкек, Октябрьский р-н, мкр 10, д. 2, кв 59",
  innKpp: "01904202310427/019001001",
  account: "1033220002348631",
  corrAccount: "30111810400000073672",
  bank: 'ОАО "МБАНК"',
  swift: "KYRSKG22",
  bik: "103032",
  corrBank: "АО ПЕРВОУРАЛЬСКБАНК",
  corrBankBik: "046577402",
  corrBankAccount: "0101810565770000402",
  corrBankSwift: "PVRBRU4V",
  signatureLabel: "Сдал",
};

export const EXECUTOR_SETTING_KEY = "executor";

export const DEFAULT_WAREHOUSES = [
  "Коледино",
  "Подольск",
  "Электросталь",
  "Тула",
  "Казань",
  "Краснодар",
  "Санкт-Петербург (Шушары)",
  "Екатеринбург",
  "Новосибирск",
  "Невинномысск",
];
