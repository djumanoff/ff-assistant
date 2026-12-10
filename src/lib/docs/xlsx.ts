import ExcelJS from "exceljs";
import type { DocModel } from "./model";

export async function renderXlsx(doc: DocModel): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Документ", { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const maxCols = Math.max(2, ...doc.sections.map((s) => (s.kind === "table" ? s.columns.length : 2)));
  const border = { style: "thin" as const, color: { argb: "FF999999" } };
  const allBorders = { top: border, left: border, bottom: border, right: border };

  // ширины колонок по первой таблице
  const firstTable = doc.sections.find((s) => s.kind === "table");
  ws.columns = Array.from({ length: maxCols }, (_, i) => ({
    width: firstTable && firstTable.kind === "table" && firstTable.columns[i] ? Math.max(8, firstTable.columns[i].width * 1.6) : 18,
  }));

  const merged = (text: string, opts: Partial<ExcelJS.Style> = {}) => {
    const r = ws.addRow([text]);
    ws.mergeCells(r.number, 1, r.number, maxCols);
    Object.assign(r.getCell(1), opts);
    r.getCell(1).alignment = { wrapText: true, vertical: "top", ...(opts.alignment ?? {}) };
    return r;
  };

  merged(doc.title, { font: { bold: true, size: 14 }, alignment: { horizontal: "center" } });
  ws.addRow([]);
  for (const [k, v] of doc.meta) {
    const r = ws.addRow([k, v]);
    r.getCell(1).font = { bold: true };
    if (maxCols > 2) ws.mergeCells(r.number, 2, r.number, maxCols);
  }

  for (const s of doc.sections) {
    if (s.kind === "heading") { ws.addRow([]); merged(s.text, { font: { bold: true, size: 12 } }); }
    else if (s.kind === "text") merged(s.text, { font: { bold: !!s.bold } });
    else if (s.kind === "table") {
      ws.addRow([]);
      const h = ws.addRow(s.columns.map((c) => c.header));
      h.eachCell((c) => { c.font = { bold: true }; c.border = allBorders; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } }; c.alignment = { wrapText: true, vertical: "middle" }; });
      s.rows.forEach((row, ri) => {
        const r = ws.addRow(row.map((v) => v ?? ""));
        r.eachCell({ includeEmpty: true }, (c, ci) => {
          if (ci > s.columns.length) return;
          c.border = allBorders;
          c.alignment = { wrapText: true, vertical: "top", horizontal: s.columns[ci - 1]?.align ?? "left" };
          if (s.boldRows?.includes(ri)) c.font = { bold: true };
          if (typeof row[ci - 1] === "number") { if (s.columns[ci - 1]?.money) c.numFmt = "#,##0.00"; }
        });
      });
      if (s.footer) {
        const r = ws.addRow(s.footer.map((v) => v ?? ""));
        r.eachCell({ includeEmpty: true }, (c, ci) => {
          if (ci > s.columns.length) return;
          c.font = { bold: true }; c.border = allBorders;
          c.alignment = { horizontal: s.columns[ci - 1]?.align ?? "left" };
          if (typeof s.footer![ci - 1] === "number") { if (s.columns[ci - 1]?.money) c.numFmt = "#,##0.00"; }
        });
      }
    } else if (s.kind === "parties") {
      ws.addRow([]);
      const half = Math.max(1, Math.floor(maxCols / 2));
      const height = Math.max(...s.blocks.map((b) => b.lines.length + (b.sign ? 2 : 1)));
      for (let i = 0; i < height; i++) {
        const r = ws.addRow([]);
        s.blocks.forEach((b, bi) => {
          const col = bi * half + 1;
          const lines = [b.title, ...b.lines, ...(b.sign ? ["", `${b.sign} ____________________`] : [])];
          const cell = r.getCell(col);
          cell.value = lines[i] ?? "";
          cell.alignment = { wrapText: true, vertical: "top" };
          if (i === 0) cell.font = { bold: true };
          const end = bi === s.blocks.length - 1 ? maxCols : col + half - 1;
          if (end > col) ws.mergeCells(r.number, col, r.number, end);
        });
      }
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
