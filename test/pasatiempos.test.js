import assert from 'node:assert/strict';
import { test } from 'node:test';
import { azar, crearSopa, crearSudoku, enCasillas, leerEnSopa, resolverSudoku, esFacil, revisarPalabras } from '../pasatiempos.js';
import { TEMAS as POR_IDIOMA } from '../temas.js';
import { ponerIdioma } from '../textos.js';
import { VETADAS as VETADAS_POR_IDIOMA } from '../vetadas.js';

const TEMAS = POR_IDIOMA.es;
const VETADAS = VETADAS_POR_IDIOMA.es;

const SEMILLAS = Array.from({ length: 40 }, (_, i) => `serie-${i}`);

// Lector propio, escrito aparte del motor, para no comprobar el motor consigo mismo.
function rutas(filas, palabra) {
  const n = filas.length;
  const halladas = [];
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) {
    if (!df && !dc) continue;
    const celdas = Array.from(palabra, (_, i) => [f + df * i, c + dc * i]);
    if (celdas.every(([y, x], i) => filas[y]?.[x] === palabra[i])) halladas.push(celdas.map(p => p.join()).sort().join(' '));
  }
  return halladas.filter((ruta, i) => halladas.indexOf(ruta) === i);
}

const casillasDe = p => Array.from(p.casillas, (_, i) => [p.fila + p.df * i, p.columna + p.dc * i]);

test('las tildes se quitan en la rejilla y la ñ se queda', () => {
  assert.equal(enCasillas('Jamón'), 'JAMON');
  assert.equal(enCasillas('piña'), 'PIÑA');
  assert.equal(enCasillas('pin\u0303a'), 'PIÑA');
  assert.equal(enCasillas('pingüino'), 'PINGUINO');
  assert.equal(enCasillas('aloe vera'), 'ALOEVERA');
  assert.equal(enCasillas('hot-dog 2'), 'HOTDOG');
  assert.equal(enCasillas('  '), '');
});

test('la misma semilla da siempre lo mismo y otra da otra cosa', () => {
  const serie = Array.from({ length: 50 }, azar('uno'));
  assert.deepEqual(serie, Array.from({ length: 50 }, azar('uno')));
  assert.ok(serie.every(x => x >= 0 && x < 1));
  assert.notDeepEqual(serie, Array.from({ length: 50 }, azar('dos')));
  const pedido = { palabras: TEMAS[0].palabras, vetadas: VETADAS };
  assert.deepEqual(crearSopa({ ...pedido, semilla: 'x' }), crearSopa({ ...pedido, semilla: 'x' }));
  assert.notDeepEqual(crearSopa({ ...pedido, semilla: 'x' }).filas, crearSopa({ ...pedido, semilla: 'y' }).filas);
  assert.deepEqual(crearSudoku({ semilla: 7 }), crearSudoku({ semilla: 7 }));
  assert.notDeepEqual(crearSudoku({ semilla: 7 }), crearSudoku({ semilla: 8 }));
});

test('todos los temas con 6 semillas: cada palabra una sola vez y ninguna fea por azar', () => {
  for (const tema of TEMAS) {
    assert.equal(tema.palabras.length, 12, tema.id);
    for (const semilla of SEMILLAS.slice(0, 6)) {
      const { lado, filas, palabras, descartadas } = crearSopa({ palabras: tema.palabras, semilla, vetadas: VETADAS });
      const donde = `${tema.id} ${semilla}`;
      const mayor = Math.max(10, ...tema.palabras.map(p => enCasillas(p).length));
      assert.deepEqual(descartadas, [], donde);
      assert.ok(lado >= mayor && lado <= mayor + 1, `${donde}: lado ${lado}`);
      assert.equal(filas.length, lado, donde);
      assert.ok(filas.every(f => f.length === lado && /^[A-ZÑ]+$/.test(f)), donde);
      assert.deepEqual(palabras.map(p => p.texto), tema.palabras, donde);
      const propias = palabras.map(p => {
        const celdas = casillasDe(p);
        assert.equal(celdas.map(([f, c]) => filas[f][c]).join(''), p.casillas, `${donde}: ${p.texto}`);
        assert.ok([[0, 1], [1, 0], [1, 1]].some(([df, dc]) => df === p.df && dc === p.dc), `${donde}: dirección`);
        assert.equal(rutas(filas, p.casillas).length, 1, `${donde}: ${p.texto} sale más de una vez`);
        return celdas.map(x => x.join());
      });
      for (const fea of VETADAS) for (const ruta of rutas(filas, fea)) {
        assert.ok(propias.some(s => ruta.split(' ').every(x => s.includes(x))), `${donde}: se lee ${fea}`);
      }
    }
  }
});

test('las palabras no van todas en la misma dirección', () => {
  for (const semilla of SEMILLAS) {
    const { palabras } = crearSopa({ palabras: TEMAS[1].palabras, semilla, vetadas: VETADAS });
    for (const [df, dc] of [[0, 1], [1, 0], [1, 1]]) {
      assert.ok(palabras.filter(p => p.df === df && p.dc === dc).length >= 2, `${semilla}: ${df},${dc}`);
    }
  }
});

test('sin diagonales, solo hacia la derecha y hacia abajo', () => {
  const { palabras } = crearSopa({ palabras: TEMAS[2].palabras, semilla: 1, vetadas: VETADAS, diagonales: false });
  assert.ok(palabras.every(p => p.df + p.dc === 1));
});

test('lo que no se puede usar se descarta y se dice por qué', () => {
  const { palabras, descartadas } = crearSopa({
    palabras: ['sol', ' girasol ', 'Limón', 'limon', 'tú', '123', '', 'electroencefalografista', 'mesa'], semilla: 3, vetadas: VETADAS,
  });
  assert.deepEqual(palabras.map(p => p.texto), ['girasol', 'Limón', 'mesa']);
  assert.deepEqual(Object.fromEntries(descartadas.map(d => [d.texto, d.motivo])), {
    sol: 'dentro-de-otra', limon: 'repetida', 'tú': 'corta', 123: 'corta', electroencefalografista: 'larga',
  });
});

test('una palabra que se lee dentro de otra también al revés se descarta', () => {
  const descarta = palabras => crearSopa({ palabras, semilla: 1 }).descartadas;
  assert.deepEqual(descarta(['ramo', 'aromas', 'pan']), []);
  assert.deepEqual(descarta(['roma', 'amorosa', 'pan']), [{ texto: 'roma', motivo: 'dentro-de-otra' }]);
  assert.deepEqual(descarta(['roma', 'amor', 'pan']), [{ texto: 'amor', motivo: 'dentro-de-otra' }]);
});

test('revisarPalabras dice qué pasa con cada una', () => {
  const motivos = (lista, tope) => Object.fromEntries(revisarPalabras(lista, tope).map(p => [p.texto, p.motivo ?? p.casillas]));
  assert.deepEqual(motivos(['abuela Encarna', 'pingüino', 'Barça', 'jamón', 'jamon', '日本', 'extraordinario']), {
    'abuela Encarna': 'ABUELAENCARNA', 'pingüino': 'PINGUINO', 'Barça': 'BARCA', 'jamón': 'JAMON', jamon: 'repetida', '日本': 'corta', extraordinario: 'EXTRAORDINARIO',
  });
  assert.deepEqual(motivos(['sol', 'mar', 'pan'], 2), { sol: 'SOL', mar: 'MAR', pan: 'sobra' });
  assert.deepEqual(revisarPalabras([' ', '']), []);
});

test('con más de doce palabras valen las doce primeras', () => {
  const muchas = [...TEMAS[0].palabras, ...TEMAS[3].palabras.slice(0, 3)];
  const { palabras, descartadas } = crearSopa({ palabras: muchas, semilla: 1, vetadas: VETADAS });
  assert.deepEqual(palabras.map(p => p.texto), TEMAS[0].palabras);
  assert.deepEqual(descartadas.map(d => d.motivo), ['sobra', 'sobra', 'sobra']);
});

test('una palabra vetada que pide el usuario sí entra, y una lista sin palabras es un error', () => {
  const { palabras } = crearSopa({ palabras: ['viuda', 'verano'], semilla: 1, vetadas: VETADAS });
  assert.equal(palabras.length, 2);
  assert.throws(() => crearSopa({ palabras: [' ', 'tú'], semilla: 1 }), /al menos una palabra/i);
});

test('palabras capicúas y con ñ', () => {
  const { filas, palabras } = crearSopa({ palabras: ['reconocer', 'oso', 'ñandú', 'caña'], semilla: 5, vetadas: VETADAS });
  for (const p of palabras) assert.equal(rutas(filas, p.casillas).length, 1, p.texto);
  assert.equal(leerEnSopa(filas, 'RECONOCER').length, 1);
  assert.equal(leerEnSopa(filas, 'ÑANDU').length, 1);
});

test('las palabras de catorce letras caben', () => {
  const largas = ['ABCDEFGHIJKLMN', 'BCDEFGHIJKLMNO', 'CDEFGHIJKLMNOP'];
  const { lado, palabras } = crearSopa({ palabras: largas, semilla: 1 });
  assert.equal(palabras.length, 3);
  assert.ok(lado >= 14 && lado <= 15);
});

const unidades = [];
for (let i = 0; i < 9; i++) {
  unidades.push(Array.from({ length: 9 }, (_, j) => i * 9 + j));
  unidades.push(Array.from({ length: 9 }, (_, j) => j * 9 + i));
  unidades.push(Array.from({ length: 9 }, (_, j) => (Math.floor(i / 3) * 3 + Math.floor(j / 3)) * 9 + (i % 3) * 3 + (j % 3)));
}

test('sudokus fáciles: solución única, sin atascos y de 36 a 40 cifras', () => {
  for (const semilla of SEMILLAS) {
    const { pistas, solucion } = crearSudoku({ semilla });
    assert.equal(pistas.length, 81);
    for (const u of unidades) assert.deepEqual(u.map(i => solucion[i]).sort(), [1, 2, 3, 4, 5, 6, 7, 8, 9], semilla);
    assert.ok(pistas.every((v, i) => v === 0 || v === solucion[i]), semilla);
    const dadas = pistas.filter(Boolean).length;
    assert.ok(dadas >= 36 && dadas <= 40, `${semilla}: ${dadas}`);
    assert.ok(pistas.every((v, i) => Boolean(v) === Boolean(pistas[80 - i])), `${semilla}: sin simetría`);
    assert.equal(resolverSudoku(pistas), 1, semilla);
    assert.equal(esFacil(pistas), true, semilla);
  }
});

test('el contador de soluciones y esFacil distinguen', () => {
  const { pistas, solucion } = crearSudoku({ semilla: 'z' });
  assert.equal(resolverSudoku(solucion), 1);
  assert.equal(resolverSudoku(Array(81).fill(0)), 2);
  const rota = [...pistas];
  const hueco = rota.indexOf(0);
  const fila = Math.floor(hueco / 9) * 9;
  rota[hueco] = rota.slice(fila, fila + 9).find(Boolean);
  assert.equal(resolverSudoku(rota), 0);
  assert.equal(esFacil(Array(81).fill(0)), false);
  // Solución única, pero hace falta probar: el sudoku publicado de Arto Inkala de 2012.
  const dificil = Array.from('800000000003600000070090200050007000000045700000100030001000068008500010090000400', Number);
  assert.equal(resolverSudoku(dificil), 1);
  assert.equal(esFacil(dificil), false);
});

test('una hoja tarda menos de 100 ms de media', () => {
  const inicio = performance.now();
  SEMILLAS.forEach((semilla, i) => {
    crearSopa({ palabras: TEMAS[i % TEMAS.length].palabras, semilla, vetadas: VETADAS });
    crearSudoku({ semilla });
  });
  assert.ok((performance.now() - inicio) / (2 * SEMILLAS.length) < 100);
});
