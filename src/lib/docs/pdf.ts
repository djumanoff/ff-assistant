import PDFDocument from "pdfkit";
import path from "node:path";
import { cellText, type DocModel } from "./model";

const FONT_DIR = path.join(process.cwd(), "public", "fonts");

export async function renderPdf(doc: DocModel): Promise<Buffer> {
  const pdf = new PDFDocument({ size: "A4", margins: { top: 40, bottom: 40, left: 40, right: 40 }, bufferPages: true });
  pdf.registerFont("R", path.join(FONT_DIR, "DejaVuSans.ttf"));
  pdf.registerFont("B", path.join(FONT_DIR, "DejaVuSans-Bold.ttf"));
  const chunks: Buffer[] = [];
  pdf.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => pdf.on("end", () => res(Buffer.concat(chunks))));

  const L = pdf.page.margins.left;
  const W = pdf.page.width - L - pdf.page.margins.right;
  const bottom = () => pdf.page.height - pdf.page.margins.bottom;
  const ensure = (h: number) => { if (pdf.y + h > bottom()) pdf.addPage(); };

  pdf.font("B").fontSize(14).text(doc.title, L, pdf.y, { width: W, align: "center" });
  pdf.moveDown(0.8);
  for (const [k, v] of doc.meta) {
    pdf.font("B").fontSize(10).text(`${k}: `, L, pdf.y, { continued: true }).font("R").text(v);
  }

  for (const s of doc.sections) {
    if (s.kind === "heading") { pdf.moveDown(0.8); ensure(30); pdf.font("B").fontSize(12).text(s.text, L, pdf.y, { width: W }); }
    else if (s.kind === "text") { pdf.font(s.bold ? "B" : "R").fontSize(10).text(s.text, L, pdf.y, { width: W }); }
    else if (s.kind === "table") {
      pdf.moveDown(0.5);
      const total = s.columns.reduce((a, c) => a + c.width, 0);
      const widths = s.columns.map((c) => (c.width / total) * W);
      const pad = 4;
      const drawRow = (cells: string[], bold: boolean, fill?: string) => {
        pdf.font(bold ? "B" : "R").fontSize(9);
        const h = Math.max(...cells.map((t, i) => pdf.heightOfString(t || " ", { width: widths[i] - pad * 2 }))) + pad * 2;
        if (pdf.y + h > bottom()) { pdf.addPage(); drawHeader(); pdf.font(bold ? "B" : "R").fontSize(9); }
        const y = pdf.y;
        let x = L;
        cells.forEach((t, i) => {
          if (fill) pdf.rect(x, y, widths[i], h).fill(fill).fillColor("black");
          pdf.rect(x, y, widths[i], h).lineWidth(0.5).strokeColor("#999999").stroke();
          pdf.text(t, x + pad, y + pad, { width: widths[i] - pad * 2, align: s.columns[i].align ?? "left" });
          x += widths[i];
        });
        pdf.x = L;
        pdf.y = y + h;
      };
      const drawHeader = () => drawRow(s.columns.map((c) => c.header), true, "#EEF2FF");
      drawHeader();
      s.rows.forEach((r, i) => drawRow(r.map((v, ci) => cellText(v, s.columns[ci]?.money)), !!s.boldRows?.includes(i)));
      if (s.footer) drawRow(s.footer.map((v, ci) => cellText(v, s.columns[ci]?.money)), true);
    } else if (s.kind === "parties") {
      pdf.moveDown(1.2);
      const colW = W / s.blocks.length;
      pdf.font("R").fontSize(8.5);
      const heights = s.blocks.map((b) => {
        const body = [...b.lines, ...(b.sign ? ["", `${b.sign} ____________________`] : [])].join("\n");
        return pdf.heightOfString(body, { width: colW - 10 }) + 20;
      });
      ensure(Math.max(...heights));
      const y0 = pdf.y;
      s.blocks.forEach((b, i) => {
        const x = L + i * colW;
        pdf.font("B").fontSize(10).text(b.title, x, y0, { width: colW - 10 });
        pdf.font("R").fontSize(8.5).text([...b.lines, ...(b.sign ? ["", `${b.sign} ____________________`] : [])].join("\n"), x, pdf.y + 2, { width: colW - 10 });
      });
      pdf.x = L;
      pdf.y = y0 + Math.max(...heights);
    }
  }

  const range = pdf.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    pdf.switchToPage(i);
    pdf.page.margins.bottom = 0; // иначе текст у нижнего края создаёт лишнюю страницу
    pdf.font("R").fontSize(8).fillColor("#888888").text(`стр. ${i + 1} из ${range.count}`, L, pdf.page.height - 28, { width: W, align: "right", lineBreak: false });
  }
  pdf.end();
  return done;
}
