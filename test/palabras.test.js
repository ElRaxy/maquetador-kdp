import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explicarPalabras, separarPalabras } from '../palabras.js';

const notas = (...palabras) => explicarPalabras([palabras]).notas;
const nota = (...palabras) => notas(...palabras).at(-1);

test('separa por líneas, comas y puntos y comas, sin huecos', () => {
  assert.deepEqual(separarPalabras(' sol, mar;\n\npan de molde \r\n'), ['sol', 'mar', 'pan de molde']);
  assert.deepEqual(separarPalabras(' \n'), []);
});

test('el resumen cuenta las que entran', () => {
  const resumen = (...listas) => explicarPalabras(listas).resumen;
  const doce = 'mesa silla lámpara cama puerta ventana espejo alfombra cortina estante reloj cuadro'.split(' ');
  assert.equal(resumen([]), 'Escribe una palabra en cada línea. Con una basta, y caben hasta doce.');
  assert.equal(resumen(['ay']), 'Todavía no entra ninguna.');
  assert.equal(resumen(['sol']), 'Entra una palabra. Caben hasta doce.');
  assert.equal(resumen(['sol', 'pan', 'ay']), 'Entran 2 palabras. Caben hasta doce.');
  assert.equal(resumen(doce), 'Entran doce y la hoja está completa.');
  assert.equal(resumen(doce, ['sol', 'pan']), 'Entran 14 palabras, repartidas en 2 sopas.');
  assert.equal(explicarPalabras([doce, ['sol']]).entran, 13);
});

test('las que no entran dicen por qué', () => {
  assert.deepEqual(nota('sol', 'ay'), { entra: false, texto: '«ay» no entra. Hacen falta al menos tres letras.' });
  assert.deepEqual(nota('sol', '2027'), { entra: false, texto: '«2027» no entra. Hacen falta al menos tres letras y los números no cuentan.' });
  assert.deepEqual(nota('electrodomésticos'), { entra: false, texto: '«electrodomésticos» no entra. Tiene 17 letras y caben 14.' });
  assert.deepEqual(nota('jamón', 'Jamon'), { entra: false, texto: '«Jamon» está repetida. Solo se pone una vez.' });
  assert.deepEqual(nota('girasol', 'sol'), { entra: false, texto: '«sol» no entra, porque también se leería dentro de «girasol».' });
  assert.deepEqual(notas('los', 'girasol')[0], { entra: false, texto: '«los» no entra, porque también se leería dentro de «girasol».' });
  assert.deepEqual(nota('roma', 'amor'), { entra: false, texto: '«amor» no entra, porque también se leería dentro de «roma».' });
  const trece = 'mesa silla lámpara cama puerta ventana espejo alfombra cortina estante reloj cuadro vela'.split(' ');
  assert.deepEqual(nota(...trece), { entra: false, texto: '«vela» no entra. En una hoja caben doce.' });
});

test('las que entran cambiadas dicen cómo se buscan', () => {
  assert.deepEqual(nota('abuela Encarna'), { entra: true, texto: '«abuela Encarna» se busca todo junto, ABUELAENCARNA.' });
  assert.deepEqual(nota('bien-estar'), { entra: true, texto: '«bien-estar» se busca todo junto, BIENESTAR.' });
  assert.deepEqual(nota('pingüino'), { entra: true, texto: '«pingüino» se busca sin diéresis, PINGUINO.' });
  assert.deepEqual(nota('Barça'), { entra: true, texto: '«Barça» se busca con C, BARCA.' });
  assert.deepEqual(nota('covid19'), { entra: true, texto: '«covid19» se busca como COVID.' });
  assert.deepEqual(nota('extraordinario'), { entra: true, texto: '«extraordinario» entra justa, con 14 letras. La letra de la hoja sale algo más pequeña.' });
});

test('una palabra normal, con tilde o con ñ, no lleva nota', () => {
  assert.deepEqual(notas('jamón', 'niño', 'SOL'), []);
});

test('en varias listas se mira cada una por separado', () => {
  assert.deepEqual(explicarPalabras([['girasol', 'mar'], ['sol', 'pan']]).notas, []);
});
