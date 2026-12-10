import type { DocModel } from "./model";
import { renderXlsx } from "./xlsx";
import { renderDocx } from "./docx";
import { renderPdf } from "./pdf";

export const FORMATS = {
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", render: renderXlsx },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", render: renderDocx },
  pdf: { mime: "application/pdf", render: renderPdf },
} as const;
export type Format = keyof typeof FORMATS;

export async function renderDoc(doc: DocModel, format: Format) {
  const f = FORMATS[format];
  const body = await f.render(doc);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `attachment; filename="document.${format}"; filename*=UTF-8''${encodeURIComponent(doc.fileName)}.${format}`,
      "Cache-Control": "no-store",
    },
  });
}
