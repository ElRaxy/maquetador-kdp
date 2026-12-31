import { PDFDocument } from './vendor/pdf-lib.esm.min.js';

// KDP pide los ficheros sin metadatos. La hoja de casa sí lleva título, que es lo que enseña el visor.
export async function crearPdf(titulo) {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  if (titulo) pdf.setTitle(titulo);
  return pdf;
}

// Un PNG transparente lleva canal alfa (tipos 4 y 6, en el byte 25) o un bloque tRNS delante de la imagen.
export function esTransparente(bytes) {
  const inicio = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 65536));
  return [4, 6].includes(inicio[25]) || new TextDecoder('latin1').decode(inicio).split('IDAT')[0].includes('tRNS');
}
