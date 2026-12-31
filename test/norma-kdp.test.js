import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFName, StandardFonts, degrees } from '../vendor/pdf-lib.esm.min.js';
import { crearPdf } from '../pdf.js';
import { buscarTamano } from '../medidas.js';
import { revisarInterior, revisarPortada } from '../norma-kdp.mjs';

const tamano = buscarTamano('8.5x11');
const opciones = { tamano, papel: 'blanco' };
const tapa = { ...opciones, paginas: 24 };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const fallos = reglas => reglas.filter(r => !r.bien).map(r => r.regla);
const guardar = pdf => pdf.save({ useObjectStreams: false });

const interior = async ({ paginas = 24, blancos = [], colocar = () => ({}), modificar, titulo } = {}) => {
  const pdf = await crearPdf(titulo);
  const imagen = await pdf.embedPng(png);
  for (let i = 1; i <= paginas; i++) {
    const pagina = pdf.addPage([612, 792]);
    if (!blancos.includes(i)) {
      pagina.drawImage(imagen, { x: 27, y: 18, width: 0.24, height: 0.24, ...colocar(i) });
    }
  }
  await modificar?.(pdf);
  return guardar(pdf);
};

const portada = async ({ ancho = 1245.891456, giro = 0, dibujo = `${ancho} 0 0 810 0 0 cm /Foto Do` } = {}) => {
  const pdf = await crearPdf();
  const pagina = pdf.addPage([ancho, 810]);
  pagina.setRotation(degrees(giro));
  const { context } = pdf;
  const foto = context.flateStream(new Uint8Array(5192 * 3375), {
    Type: 'XObject', Subtype: 'Image', Width: 5192, Height: 3375, ColorSpace: 'DeviceGray', BitsPerComponent: 8,
  });
  pagina.node.setXObject(PDFName.of('Foto'), context.register(foto));
  pagina.node.addContentStream(context.register(context.flateStream(dibujo)));
  return guardar(pdf);
};

const cifrado = () => interior({ modificar: pdf => {
  pdf.context.trailerInfo.Encrypt = pdf.context.register(pdf.context.obj({}));
} });

const comprobar = async (pdf, esperados) => {
  const reglas = await revisarInterior(await pdf, opciones);
  assert.deepEqual(fallos(reglas), esperados);
};

test('interior y portada válidos, con todas las reglas en orden', async () => {
  const dentro = await revisarInterior(await interior(), opciones);
  const fuera = await revisarPortada(await portada(), tapa);
  assert.deepEqual(dentro.map(r => r.regla), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(fuera.map(r => r.regla), [1, 2, 3, 4, 5, 6, 12, 13, 14]);
  assert.deepEqual(fallos(dentro), []);
  assert.deepEqual(fallos(fuera), []);
  assert.equal(dentro[7].norma, 'The minimum page and maximum page count depends on the book format, ink, paper, and trim size options you’ve chosen.');
});

test('1. El cifrado interrumpe la revisión de ambos PDF', async () => {
  const bytes = await cifrado();
  for (const reglas of [await revisarInterior(bytes, opciones), await revisarPortada(bytes, tapa)]) {
    assert.equal(reglas.length, 1);
    assert.deepEqual(fallos(reglas), [1]);
  }
});

test('2. Título en Info', () => comprobar(interior({ titulo: 'Libro' }), [2]));
test('3. Helvetica sin incrustar, sin escribir texto', () =>
  comprobar(interior({ modificar: pdf => pdf.embedFont(StandardFonts.Helvetica) }), [3]));
test('4. Solo el eje vertical baja de 300 ppp', () =>
  comprobar(interior({ colocar: () => ({ height: 72 / 299 }) }), [4]));
test('5. Opacidad de la imagen', () =>
  comprobar(interior({ colocar: () => ({ opacity: 0.5 }) }), [5]));

test('6. Exactamente 650 MB con ceros después de %%EOF', async () => {
  const bytes = new Uint8Array(650000000);
  bytes.set(await interior());
  await comprobar(bytes, [6]);
});

test('7. Solo TrimBox tiene otra anchura', () =>
  comprobar(interior({ modificar: pdf => pdf.getPage(0).setTrimBox(0, 0, 611, 792) }), [7]));
test('8. Número impar dentro del rango', () => comprobar(interior({ paginas: 25 }), [8]));
test('8. Papel sin rango para el tamaño', async () => {
  const bytes = await interior({ paginas: 72, modificar: pdf => {
    for (const pagina of pdf.getPages()) pagina.setSize(8.27 * 72, 11.69 * 72);
  } });
  const reglas = await revisarInterior(bytes, { tamano: buscarTamano('8.27x11.69'), papel: 'color-estandar' });
  assert.deepEqual(fallos(reglas), [8]);
});

test('9. Lomo a la izquierda en impares y a la derecha en pares', async () => {
  for (const numero of [1, 2]) {
    const x = numero === 1 ? 26 : 612 - 26 - 0.24;
    await comprobar(interior({ colocar: i => i === numero ? { x } : {} }), [9]);
  }
});
test('10. Margen inferior de 17 puntos', () =>
  comprobar(interior({ colocar: () => ({ y: 17 }) }), [10]));
test('11. Cinco blancas al principio u once al final', async () => {
  await comprobar(interior({ blancos: [1, 2, 3, 4, 5] }), [11]);
  await comprobar(interior({ blancos: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] }), [11]);
  await comprobar(interior({ blancos: [1, 2, 3, 4, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] }), []);
});

test('12. Portada girada', async () => {
  assert.deepEqual(fallos(await revisarPortada(await portada({ giro: 90 }), tapa)), [12]);
});
test('13. Portada demasiado estrecha, cubierta hasta sus bordes', async () => {
  assert.deepEqual(fallos(await revisarPortada(await portada({ ancho: 1245 }), tapa)), [13]);
});
test('14. Falta un punto en el borde derecho o no hay imágenes', async () => {
  for (const dibujo of ['1244.891456 0 0 810 0 0 cm /Foto Do', 'q Q']) {
    assert.deepEqual(fallos(await revisarPortada(await portada({ dibujo }), tapa)), [14]);
  }
});
test('14. Entre dos imágenes no vale: KDP pide la portada en una sola', async () => {
  const mitades = 'q 622.945728 0 0 810 0 0 cm /Foto Do Q 622.945728 0 0 810 622.945728 0 cm /Foto Do';
  const fuera = 'q 0.24 0 0 0.24 -9 -9 cm /Foto Do Q 0.24 0 0 0.24 1300 900 cm /Foto Do';
  for (const dibujo of [mitades, fuera]) {
    assert.deepEqual(fallos(await revisarPortada(await portada({ dibujo }), tapa)), [14]);
  }
});

test('Una imagen girada o sin área no se da por buena', async () => {
  const girada = await portada({ dibujo: '900 900 -900 900 622 -495 cm /Foto Do' });
  assert.deepEqual(fallos(await revisarPortada(girada, tapa)), [4, 14]);
  await comprobar(interior({ colocar: () => ({ width: 0, height: 0 }) }), [4, 9, 10, 11]);
});

test('5. Una opacidad sin el Type que la nombra', () => comprobar(interior({
  colocar: () => ({ opacity: 0.5 }),
  modificar: pdf => {
    for (const [, objeto] of pdf.context.enumerateIndirectObjects()) {
      if (objeto.has?.(PDFName.of('ca'))) objeto.delete(PDFName.of('Type'));
    }
    for (const pagina of pdf.getPages()) {
      const estados = pagina.node.Resources().lookup(PDFName.of('ExtGState'));
      for (const clave of estados.keys()) estados.lookup(clave).delete(PDFName.of('Type'));
    }
  },
}), [5]));

test('Los límites exactos entran y lo siguiente, no', async () => {
  for (const [x, esperados] of [[0.3749 * 72, []], [0.3748 * 72, [9]]]) {
    await comprobar(interior({ colocar: i => i % 2 ? { x } : {} }), esperados);
  }
  for (const [y, esperados] of [[0.2499 * 72, []], [0.2498 * 72, [10]]]) await comprobar(interior({ colocar: () => ({ y }) }), esperados);
  for (const [ancho, esperados] of [[8.501, []], [8.5012, [7]]]) {
    await comprobar(interior({ modificar: pdf => pdf.getPage(0).setTrimBox(0, 0, ancho * 72, 792) }), esperados);
  }
});

test('Contents separado, matrices encadenadas y restauración con Q', async () => {
  const bytes = await interior({ modificar: pdf => {
    const { context } = pdf;
    const { node } = pdf.getPage(0);
    const [foto] = node.Resources().lookup(PDFName.of('XObject')).keys();
    const trozos = [
      'q 2 0 0 2 27 18 cm',
      `0.12 0 0 0.12 0 0 cm ${foto} Do Q`,
      `0.24 0 0 0.24 27 18 cm ${foto} Do`,
    ];
    for (const texto of trozos) {
      node.addContentStream(context.register(context.flateStream(texto)));
    }
  } });
  await comprobar(bytes, []);
});

test('Operador desconocido y Do sin imagen impiden medir el dibujo', async () => {
  for (const [dibujo, op] of [['1 2 m', 'm'], ['/Otra Do', 'Do'], ['[3 2] 0 d', 'd'], ['(hola) Tj', 'Tj']]) {
    const bytes = await interior({ modificar: pdf => {
      const { context } = pdf;
      pdf.getPage(1).node.addContentStream(context.register(context.flateStream(dibujo)));
    } });
    const dentro = await revisarInterior(bytes, opciones);
    const fuera = await revisarPortada(await portada({ dibujo }), tapa);
    assert.deepEqual(fallos(dentro), [4, 9, 10, 11]);
    assert.deepEqual(fallos(fuera), [4, 14]);
    for (const r of [...dentro, ...fuera].filter(r => !r.bien)) assert.equal(r.bien, null);
    for (const r of dentro.filter(r => !r.bien)) assert.equal(r.medido, `no sé leer el operador ${op} de la página 2`);
    for (const r of fuera.filter(r => !r.bien)) assert.equal(r.medido, `no sé leer el operador ${op} de la página 1`);
  }
});

test('Línea de órdenes con salidas 0, 1 y 2', async t => {
  const carpeta = await mkdtemp(join(tmpdir(), 'norma-kdp-'));
  t.after(() => rm(carpeta, { recursive: true }));
  const programa = fileURLToPath(new URL('../norma-kdp.mjs', import.meta.url));
  const ejecutar = (estado, ...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [programa, ...args], { cwd: carpeta, encoding: 'utf8' });
    assert.equal(status, estado, stderr);
    return stdout;
  };
  await writeFile(join(carpeta, 'interior.pdf'), await interior());
  await writeFile(join(carpeta, 'portada.pdf'), await portada());
  await writeFile(join(carpeta, 'cifrado.pdf'), await cifrado());
  await writeFile(join(carpeta, 'roto.pdf'), 'ilegible');
  const conTexto = titulo => interior({ titulo, modificar: pdf => {
    pdf.getPage(1).node.addContentStream(pdf.context.register(pdf.context.flateStream('BT ET')));
  } });
  await writeFile(join(carpeta, 'texto.pdf'), await conTexto());
  await writeFile(join(carpeta, 'texto-y-titulo.pdf'), await conTexto('Libro'));
  assert.match(ejecutar(0, 'interior.pdf', 'portada.pdf'), /Todo bien/);
  assert.match(ejecutar(1, 'interior.pdf', '--tamano', '6x9'), /MAL {8}Tamaño de página: la página 1 mide 8.5 × 11 in \(MediaBox\) y pide 6 × 9 y 95 casos más/);
  assert.match(ejecutar(1, 'cifrado.pdf', 'portada.pdf'), /No se revisa la portada/);
  const texto = ejecutar(2, 'texto.pdf');
  assert.match(texto, /sin medir  Resolución: no sé leer el operador BT de la página 2/);
  assert.match(texto, /Quedan 4 reglas sin medir/);
  assert.doesNotMatch(texto, /MAL|Todo bien/);
  assert.match(ejecutar(1, 'texto-y-titulo.pdf'), /Falla 1 regla\nQuedan 4 reglas sin medir/);
  ejecutar(2);
  ejecutar(2, 'roto.pdf');
  ejecutar(2, 'ausente.pdf');
  ejecutar(2, 'interior.pdf', '--tamano', 'otro');
  ejecutar(2, 'interior.pdf', '--papel', 'otro');
});
