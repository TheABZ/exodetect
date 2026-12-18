// Workbench tables use known column identifiers and plain numeric cells.
export function parseCSV(text, fields) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  if (head !== fields.join(',') || !lines.length)
    throw Error('Unexpected CSV columns or missing rows');
  return lines.map((line) => {
    const cells = line.split(',');
    if (cells.length !== fields.length || cells.some((x) => !x.trim() || !Number.isFinite(+x)))
      throw Error('Invalid numeric row');
    return cells.map(Number);
  });
}
export function csv({ fields, rows }) {
  return (
    [
      fields.join(','),
      ...rows.map((row) => row.map((v) => (Number.isFinite(v) ? v : '')).join(',')),
    ].join('\r\n') + '\r\n'
  );
}
