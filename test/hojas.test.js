import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LETRA_MINIMA, crearCuaderno, crearHojaSuelta, pintarHoja, repartirHojas } from '../hojas.js';
import { TAMANOS, buscarTamano, cajaSegura } from '../medidas.js';
import { TEMAS as POR_IDIOMA } from '../temas.js';

const TEMAS = POR_IDIOMA.es;

// Ancho aproximado de Arial, algo más ancha de lo real para que el margen vaya a nuestro favor.
const medir = (texto, puntos, negrita) => texto.length * puntos * (negrita ? 0.72 : 0.66);
const A4 = cajaSegura(buscarTamano('8.27x11.69'), 24, 1);
const cuaderno = (sopas, sudokus, otros = {}) => crearCuaderno({ sopas, sudokus, listas: TEMAS, serie: 1, ...otros });
const NO_CABE = /no cabe la letra grande/;

const alto = t => ({ x: t.x, y: t.y - t.puntos * 0.75, ancho: medir(t.texto, t.puntos, t.negrita), alto: t.puntos * 0.75 });
const cuadro = r => ({ x: r.x, y: r.y, ancho: r.lado, alto: r.lado });
const sePisan = (a, b) => a.x < b.x + b.ancho - 0.01 && b.x < a.x + a.ancho - 0.01
  && a.y < b.y + b.alto - 0.01 && b.y < a.y + a.alto - 0.01;

function revisar(hojas, caja, donde) {
  hojas.forEach((hoja, n) => {
    const piezas = [...hoja.textos.map(t => [t.texto, alto(t)]), ...hoja.rejillas.map(r => ['rejilla', cuadro(r)])];
    for (const t of hoja.textos) assert.ok(t.puntos >= LETRA_MINIMA, `${donde}, hoja ${n + 1}: «${t.texto}» a ${t.puntos}`);
    for (const r of hoja.rejillas) {
      assert.ok(r.puntos >= LETRA_MINIMA, `${donde}, hoja ${n + 1}: rejilla a ${r.puntos}`);
      assert.ok(Math.abs(r.puntos - 0.66 * r.lado / r.casillas) < 0.01, `${donde}: letra y casilla`);
    }
    for (const [nombre, p] of piezas) {
      assert.ok(p.x >= 1.99 && p.y >= 1.99 && p.x + p.ancho <= caja.ancho * 72 - 1.99 && p.y + p.alto <= caja.alto * 72 - 1.99,
        `${donde}, hoja ${n + 1}: «${nombre}» toca el margen`);
    }
    piezas.forEach(([a, p], i) => piezas.slice(i + 1).forEach(([b, q]) => {
      assert.ok(!sePisan(p, q), `${donde}, hoja ${n + 1}: «${a}» pisa «${b}»`);
    }));
  });
}

test('se alternan sopas y sudokus, numerados, y cada sopa lleva su tema', () => {
  const { pasatiempos } = cuaderno(3, 5);
  assert.deepEqual(pasatiempos.map(p => p.tipo), ['sopa', 'sudoku', 'sopa', 'sudoku', 'sopa', 'sudoku', 'sudoku', 'sudoku']);
  assert.deepEqual(pasatiempos.map(p => p.numero), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(pasatiempos.filter(p => p.tipo === 'sopa').map(p => p.nombre), TEMAS.slice(0, 3).map(t => t.nombre));
  assert.ok(pasatiempos.filter(p => p.tipo === 'sudoku').every(p => p.nombre === 'Sudoku'));
});

test('la serie manda y un tipo no cambia el otro', () => {
  assert.deepEqual(cuaderno(4, 2), cuaderno(4, 2));
  const sopas = c => c.pasatiempos.filter(p => p.tipo === 'sopa').map(p => p.datos);
  const sudokus = c => c.pasatiempos.filter(p => p.tipo === 'sudoku').map(p => p.datos);
  assert.deepEqual(sopas(cuaderno(4, 2)), sopas(cuaderno(4, 9)));
  assert.deepEqual(sudokus(cuaderno(4, 2)), sudokus(cuaderno(0, 2)));
  assert.notDeepEqual(sopas(cuaderno(4, 2)), sopas(cuaderno(4, 2, { serie: 2 })));
  const trece = sopas(cuaderno(13, 0));
  assert.notDeepEqual(trece[0].filas, trece[12].filas, 'al repetir tema, otra rejilla');
});

test('en A4: una hoja por pasatiempo, las soluciones detrás y todo a 18 puntos o más', () => {
  const c = cuaderno(12, 9);
  const hojas = repartirHojas(c, A4, medir);
  assert.deepEqual(hojas.slice(0, 21).map(h => h.rejillas[0].pasatiempo.numero), c.pasatiempos.map(p => p.numero));
  assert.ok(hojas.slice(0, 21).every(h => h.rejillas.length === 1 && !h.rejillas[0].resuelta));
  const soluciones = hojas.slice(21);
  assert.ok(soluciones.length > 0 && soluciones.every(h => h.tipo === 'soluciones' && h.rejillas.every(r => r.resuelta)));
  const orden = soluciones.flatMap(h => h.rejillas.map(r => r.pasatiempo));
  assert.deepEqual(orden.map(p => p.numero), [...c.pasatiempos.filter(p => p.tipo === 'sopa'), ...c.pasatiempos.filter(p => p.tipo === 'sudoku')].map(p => p.numero));
  for (const h of soluciones) assert.equal(h.rejillas.every(r => r.pasatiempo.tipo === h.rejillas[0].pasatiempo.tipo), true);
  revisar(hojas, A4, 'A4');
  assert.ok(Math.min(...hojas.slice(0, 21).map(h => h.rejillas[0].puntos)) >= 26, 'en A4 la rejilla va mucho más grande que el mínimo');
});

test('la hoja de sopa enseña el título, la instrucción y las doce palabras en mayúsculas con tildes', () => {
  const [hoja] = repartirHojas(cuaderno(1, 0), A4, medir);
  const textos = hoja.textos.map(t => t.texto);
  assert.equal(textos[0], '1. En la cocina');
  assert.match(textos.join(' '), /Busca las palabras de abajo\. Van hacia la derecha, hacia abajo o en diagonal\./);
  for (const palabra of ['SARTÉN', 'CAZUELA', 'NEVERA']) assert.ok(textos.includes(palabra), palabra);
  assert.equal(textos.filter(t => /^[A-ZÁÉÍÓÚÜÑ]+$/.test(t)).length, 12);
  const rejilla = hoja.rejillas[0];
  assert.ok(Math.abs(rejilla.x + rejilla.lado / 2 - A4.ancho * 36) < 0.5, 'centrada');
  const primeraPalabra = hoja.textos.find(t => t.texto === 'SARTÉN');
  assert.ok(primeraPalabra.y > rejilla.y + rejilla.lado, 'la lista va debajo');
});

test('en los 16 tamaños de libro cabe todo o se dice que no', () => {
  const c = cuaderno(12, 4);
  const caben = TAMANOS.filter(tamano => {
    const caja = cajaSegura(tamano, 60, 1);
    let hojas;
    try {
      hojas = repartirHojas(c, caja, medir);
    } catch (error) {
      assert.match(error.message, NO_CABE);
      return false;
    }
    revisar(hojas, caja, tamano.id);
    return true;
  });
  for (const id of ['8.5x11', '8.27x11.69', '8x10', '7x10', '6x9']) assert.ok(caben.some(t => t.id === id), id);
});

test('un nombre largo se parte en líneas y no se sale', () => {
  const listas = [{ nombre: 'Las palabras que más le gustan a la abuela Encarnación de Peñíscola', palabras: TEMAS[0].palabras }];
  revisar(repartirHojas(cuaderno(4, 0, { listas }), A4, medir), A4, 'nombre largo');
});

test('una caja minúscula da el error y no encoge la letra', () => {
  assert.throws(() => repartirHojas(cuaderno(1, 1), { ancho: 3, alto: 4 }, medir), NO_CABE);
});

test('una hoja suelta son dos páginas: el pasatiempo sin numerar y su solución', () => {
  const caja = { x: 0, y: 0, ancho: 180 / 25.4, alto: 267 / 25.4 };
  const largas = ['extraordinario', 'paralelepípedo', 'constantinopla', 'agradecimiento', 'calentamientos'];
  const pedidos = [
    ...TEMAS.map(lista => ({ tipo: 'sopa', lista })),
    { tipo: 'sudoku' },
    { tipo: 'sopa', lista: { nombre: 'Una sola', palabras: ['sol'] } },
    { tipo: 'sopa', lista: { nombre: 'Cinco de catorce letras', palabras: largas } },
  ];
  for (const pedido of pedidos) {
    const cuadernillo = crearHojaSuelta({ ...pedido, serie: 7 });
    const nombre = pedido.lista?.nombre ?? 'Sudoku';
    const hojas = repartirHojas(cuadernillo, caja, medir);
    revisar(hojas, caja, nombre);
    assert.deepEqual(hojas.map(h => [h.tipo, h.textos[0].texto, h.rejillas.length]), [[pedido.tipo, nombre, 1], ['soluciones', 'Solución', 1]]);
    assert.deepEqual(crearHojaSuelta({ ...pedido, serie: 7 }), cuadernillo);
    assert.notDeepEqual(crearHojaSuelta({ ...pedido, serie: 8 }), cuadernillo);
  }
});

test('ninguna raya baja de 0,3 mm, el mínimo de KDP', async () => {
  const grosores = [];
  const ctx = new Proxy({}, {
    get: (puesto, clave) => {
      if (clave === 'stroke') return () => grosores.push(puesto.lineWidth);
      if (clave === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 10 });
      return puesto[clave] ?? (() => {});
    },
  });
  globalThis.document = { createElement: () => ({ getContext: () => ctx, toBlob: listo => listo('png') }) };
  try {
    for (const hoja of repartirHojas(cuaderno(4, 4), A4, medir)) await pintarHoja(hoja, A4);
  } finally {
    delete globalThis.document;
  }
  assert.ok(grosores.length > 100);
  assert.ok(Math.min(...grosores) >= 0.3 * 72 / 25.4, `la más fina mide ${Math.min(...grosores)} puntos`);
});
