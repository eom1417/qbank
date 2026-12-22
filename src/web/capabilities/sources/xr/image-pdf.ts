/** The longest side a page picture keeps: enough for OCR of an A4 page at 300 dpi. */
const MAX_SIDE = 3508;
/** An A4 page's long side in PDF points; the picture fills a page of its own shape. */
const PAGE_LONG = 842;
const JPEG_QUALITY = 0.92;

export interface Jpeg {
  bytes: Uint8Array;
  width: number;
  height: number;
}

/** A one-page PDF holding a JPEG as it is, uncropped (ISO 32000: DCTDecode). */
export function jpegPdf({ bytes, width, height }: Jpeg): Uint8Array<ArrayBuffer> {
  const scale = PAGE_LONG / Math.max(width, height);
  const [w, h] = [(width * scale).toFixed(2), (height * scale).toFixed(2)];
  const draw = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
  const image = `/Type /XObject /Subtype /Image /Width ${width} /Height ${height}`;
  const objects: (string | Uint8Array)[][] = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents 4 0 R`,
      ' /Resources << /XObject << /Im0 5 0 R >> >> >>',
    ],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
    [
      `<< ${image} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      ` /Length ${bytes.length} >>\nstream\n`,
      bytes,
      '\nendstream',
    ],
  ];
  return assemble(objects);
}

/** The objects in a file, with the cross-reference table their places are read from. */
function assemble(objects: (string | Uint8Array)[][]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  let size = 0;
  const write = (part: string | Uint8Array) => {
    const chunk = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(chunk);
    size += chunk.length;
  };
  write('%PDF-1.4\n');
  const places = objects.map((object, i) => {
    const place = size;
    [`${i + 1} 0 obj\n`, ...object, '\nendobj\n'].forEach(write);
    return `${String(place).padStart(10, '0')} 00000 n \n`;
  });
  const table = size;
  const count = objects.length + 1;
  write(`xref\n0 ${count}\n0000000000 65535 f \n${places.join('')}`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const file = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

/** The picture upright, on white, no larger than a page needs, as a JPEG. */
async function asJpeg(file: File): Promise<Jpeg> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const width = Math.round(picture.width * scale);
  const height = Math.round(picture.height * scale);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no canvas');
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.drawImage(picture, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('not encoded');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/** A picture this browser cannot open: said to the owner in its own words. */
export class UnreadableImage extends Error {}

/** A photo or scan of a page as the PDF the server reads (its OCR takes it from there). */
export async function imageToPdf(file: File): Promise<File> {
  const jpeg = await asJpeg(file).catch(() => {
    throw new UnreadableImage(file.name);
  });
  const name = `${file.name.replace(/\.[^.]+$/, '')}.pdf`;
  return new File([jpegPdf(jpeg)], name, { type: 'application/pdf' });
}
