// Универсальная модель документа: из неё строятся Excel, Word и PDF.
export type Cell = string | number | null;
export type Align = "left" | "right" | "center";
export type Column = { header: string; width: number; align?: Align; money?: boolean }; // width — относительная доля

export type Section =
  | { kind: "heading"; text: string }
  | { kind: "text"; text: string; bold?: boolean }
  | { kind: "table"; columns: Column[]; rows: Cell[][]; footer?: Cell[]; boldRows?: number[] }
  | { kind: "parties"; blocks: { title: string; lines: string[]; sign?: string }[] };

export type DocModel = {
  fileName: string; // без расширения
  title: string;
  meta: [string, string][];
  sections: Section[];
};

export const cellText = (c: Cell, money = false) =>
  c === null || c === undefined ? ""
    : typeof c === "number" ? c.toLocaleString("ru-RU", money ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 })
    : c;
