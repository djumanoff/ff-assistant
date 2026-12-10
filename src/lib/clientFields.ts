export const CLIENT_FIELDS = [
  { name: "name", label: "Название / ФИО контрагента", required: true },
  { name: "legalName", label: "Полное юридическое наименование" },
  { name: "inn", label: "ИНН" },
  { name: "kpp", label: "КПП" },
  { name: "ogrn", label: "ОГРН / ОГРНИП" },
  { name: "legalAddress", label: "Юридический адрес", wide: true },
  { name: "actualAddress", label: "Фактический адрес", wide: true },
  { name: "bankName", label: "Банк" },
  { name: "bik", label: "БИК" },
  { name: "account", label: "Расчётный счёт" },
  { name: "corrAccount", label: "Корр. счёт" },
  { name: "director", label: "Руководитель / подписант" },
  { name: "phone", label: "Телефон" },
  { name: "email", label: "Email" },
  { name: "notes", label: "Примечание", wide: true },
] as const;

export type ClientFieldName = (typeof CLIENT_FIELDS)[number]["name"];

export function clientDataFromForm(fd: FormData) {
  const data: Record<string, string | null> = {};
  for (const f of CLIENT_FIELDS) {
    const v = String(fd.get(f.name) ?? "").trim();
    data[f.name] = v || null;
  }
  return data as Record<ClientFieldName, string | null> & { name: string };
}
