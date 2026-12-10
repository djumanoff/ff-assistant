export function ExportButtons({ base }: { base: string }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <a className="btn-secondary" href={`${base}/xlsx`}>Excel</a>
      <a className="btn-secondary" href={`${base}/pdf`}>PDF</a>
      <a className="btn-secondary" href={`${base}/docx`}>Word</a>
    </div>
  );
}
