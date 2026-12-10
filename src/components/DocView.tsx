import { cellText, type DocModel } from "@/lib/docs/model";

/** HTML-предпросмотр документа (та же модель, что и для выгрузок) */
export function DocView({ doc }: { doc: DocModel }) {
  return (
    <div className="card overflow-x-auto bg-white text-sm print:border-0 print:shadow-none">
      <h2 className="mb-3 text-center text-lg font-semibold">{doc.title}</h2>
      <div className="mb-3 space-y-0.5">
        {doc.meta.map(([k, v]) => <div key={k}><b>{k}:</b> {v}</div>)}
      </div>
      {doc.sections.map((s, i) => {
        if (s.kind === "heading") return <h3 key={i} className="mt-4 mb-1 font-semibold">{s.text}</h3>;
        if (s.kind === "text") return <p key={i} className={`mt-2 ${s.bold ? "font-semibold" : ""}`}>{s.text}</p>;
        if (s.kind === "table") return (
          <table key={i} className="mt-2 w-full border-collapse text-xs sm:text-sm">
            <thead><tr>{s.columns.map((c) => <th key={c.header} className="border border-slate-300 bg-indigo-50 px-2 py-1 text-left">{c.header}</th>)}</tr></thead>
            <tbody>
              {s.rows.map((r, ri) => (
                <tr key={ri} className={s.boldRows?.includes(ri) ? "font-semibold" : ""}>
                  {s.columns.map((c, ci) => <td key={ci} className={`border border-slate-300 px-2 py-1 ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""}`}>{cellText(r[ci] ?? null, c.money)}</td>)}
                </tr>
              ))}
            </tbody>
            {s.footer && <tfoot><tr className="font-semibold">{s.columns.map((c, ci) => <td key={ci} className={`border border-slate-300 px-2 py-1 ${c.align === "right" ? "text-right" : ""}`}>{cellText(s.footer![ci] ?? null, c.money)}</td>)}</tr></tfoot>}
          </table>
        );
        return (
          <div key={i} className="mt-6 grid gap-6 sm:grid-cols-2">
            {s.blocks.map((b) => (
              <div key={b.title}>
                <div className="font-semibold">{b.title}</div>
                {b.lines.map((l) => <div key={l} className="text-xs text-slate-700">{l}</div>)}
                {b.sign && <div className="mt-6">{b.sign} ____________________</div>}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
