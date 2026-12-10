import {
  AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, ShadingType,
} from "docx";
import { cellText, type Align, type DocModel } from "./model";

const al = (a?: Align) => (a === "right" ? AlignmentType.RIGHT : a === "center" ? AlignmentType.CENTER : AlignmentType.LEFT);
const FONT = "Arial";
const p = (text: string, o: { bold?: boolean; size?: number; align?: Align } = {}) =>
  new Paragraph({ alignment: al(o.align), children: [new TextRun({ text, bold: o.bold, size: o.size ?? 20, font: FONT })] });
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

export async function renderDocx(doc: DocModel): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [p(doc.title, { bold: true, size: 28, align: "center" }), p("")];
  for (const [k, v] of doc.meta) {
    children.push(new Paragraph({ children: [new TextRun({ text: `${k}: `, bold: true, font: FONT, size: 20 }), new TextRun({ text: v, font: FONT, size: 20 })] }));
  }
  for (const s of doc.sections) {
    if (s.kind === "heading") { children.push(p("")); children.push(p(s.text, { bold: true, size: 24 })); }
    else if (s.kind === "text") children.push(p(s.text, { bold: s.bold }));
    else if (s.kind === "table") {
      children.push(p(""));
      const total = s.columns.reduce((a, c) => a + c.width, 0);
      const mkRow = (cells: (string | number | null)[], bold: boolean, header = false) =>
        new TableRow({
          tableHeader: header,
          children: s.columns.map((c, i) => new TableCell({
            width: { size: Math.round((c.width / total) * 100), type: WidthType.PERCENTAGE },
            shading: header ? { type: ShadingType.CLEAR, fill: "EEF2FF", color: "auto" } : undefined,
            children: [p(header ? c.header : cellText(cells[i] ?? null, c.money), { bold, size: 18, align: header ? "left" : c.align })],
          })),
        });
      const rows = [mkRow([], true, true), ...s.rows.map((r, i) => mkRow(r, !!s.boldRows?.includes(i)))];
      if (s.footer) rows.push(mkRow(s.footer, true));
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
    } else if (s.kind === "parties") {
      children.push(p(""));
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [new TableRow({
          children: s.blocks.map((b) => new TableCell({
            width: { size: Math.round(100 / s.blocks.length), type: WidthType.PERCENTAGE },
            borders: { top: none, bottom: none, left: none, right: none },
            children: [p(b.title, { bold: true }), ...b.lines.map((l) => p(l, { size: 18 })), ...(b.sign ? [p(""), p(`${b.sign} ____________________`)] : [])],
          })),
        })],
      }));
    }
  }
  const d = new Document({
    styles: { default: { document: { run: { font: FONT } } } },
    sections: [{ properties: { page: { margin: { top: 850, bottom: 850, left: 1000, right: 850 } } }, children }],
  });
  return Packer.toBuffer(d);
}
