import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { crearPdf, esTransparente } from '../pdf.js';
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';

test('el PDF de un libro va sin metadatos y el de la hoja, solo con título', async () => {
  for (const [titulo, esperado] of [[undefined, 0], ['Sudoku fácil', 1]]) {
    const pdf = await crearPdf(titulo);
    pdf.addPage();
    const leido = await PDFDocument.load(await pdf.save(), { updateMetadata: false });
    const datos = [leido.getTitle(), leido.getAuthor(), leido.getCreator(), leido.getProducer(), leido.getCreationDate(), leido.getModificationDate()];
    assert.equal(datos.filter(Boolean).length, esperado);
    assert.equal(leido.getTitle(), titulo);
  }
});

test('reconoce los PNG transparentes por su cabecera', async () => {
  const png = (tipo, trozos = '') => new TextEncoder().encode(`${'\0'.repeat(25)}${String.fromCharCode(tipo)}${trozos}IDAT tRNS`).buffer;
  assert.equal(esTransparente(png(6)), true);
  assert.equal(esTransparente(png(4)), true);
  assert.equal(esTransparente(png(3, 'PLTE tRNS ')), true);
  assert.equal(esTransparente(png(3, 'PLTE ')), false);
  assert.equal(esTransparente(png(2)), false);
  const { buffer, byteOffset, length } = await readFile(new URL('../ejemplo/dibujos/01.png', import.meta.url));
  assert.equal(esTransparente(buffer.slice(byteOffset, byteOffset + length)), false);
});
