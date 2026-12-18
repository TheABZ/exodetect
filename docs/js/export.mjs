import { csv } from './csv.mjs';
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function save(format, id, table, render) {
  const name = 'exodetect-' + id + '.' + format;
  if (format === 'csv')
    return download(new Blob([csv(table)], { type: 'text/csv;charset=utf-8' }), name);
  const svg = new Blob([new XMLSerializer().serializeToString(render())], {
    type: 'image/svg+xml;charset=utf-8',
  });
  if (format === 'svg') return download(svg, name);
  const image = new Image();
  image.src = URL.createObjectURL(svg);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth * 2;
    canvas.height = image.naturalHeight * 2;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw Error('PNG encoding failed');
    download(png, name);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
