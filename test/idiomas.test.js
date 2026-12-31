import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { crearCuaderno, crearHojaSuelta, repartirHojas } from '../hojas.js';
import { explicarPalabras } from '../palabras.js';
import { crearSopa, enCasillas } from '../pasatiempos.js';
import { TEMAS } from '../temas.js';
import { TEXTOS, ponerIdioma } from '../textos.js';
import { VETADAS } from '../vetadas.js';

afterEach(() => ponerIdioma('es'));

const leer = ruta => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const CASTELLANO = /[áéíóúüñ¿¡«»]|(?<!\p{L})(el|la|los|las|un|una|de|del|con|sin|por|para|que|en|y|no se|hoja|palabras?|letras?|libro|portada|página|imprimir|guardar)(?!\p{L})/iu;
const INGLES = /[“”]|(?<!\p{L})(the|an|of|with|without|for|that|and|or|is|are|your?|words?|letters?|book|cover|pages?|print|save|sheet|puzzles?)(?!\p{L})/iu;

// Los textos con huecos se llaman con datos que no son de ningún idioma.
const decir = valor => {
  if (typeof valor === 'string') return [valor];
  if (typeof valor === 'object') return Object.values(valor).flatMap(decir);
  const cara = { nombre: 'x.png', ancho: 1, alto: 2, anchoCara: 3, altoCara: 4, ppp: 5 };
  if (valor === TEXTOS.es.caraAjustada || valor === TEXTOS.en.caraAjustada) return [valor(cara)];
  if (valor === TEXTOS.es.altSopa || valor === TEXTOS.en.altSopa) return [valor('X', ['a']), valor('X', ['a', 'b'])];
  if (valor === TEXTOS.es.pocosPixeles || valor === TEXTOS.en.pocosPixeles) return [valor(['x.png'], 0, 1, 2), valor(['x.png'], 2, 1, 2)];
  return [valor(3, 4, 5)];
};
const forma = valor => (typeof valor === 'object'
  ? Object.fromEntries(Object.entries(valor).map(([clave, v]) => [clave, forma(v)]))
  : `${typeof valor} ${typeof valor === 'function' ? valor.length : ''}`);

test('los dos idiomas tienen los mismos textos y ninguno está en el otro', () => {
  assert.deepEqual(forma(TEXTOS.en), forma(TEXTOS.es));
  const { locale, ...enIngles } = TEXTOS.en;
  for (const [clave, valor] of Object.entries(enIngles)) {
    for (const frase of decir(valor)) assert.doesNotMatch(frase.replace(/^en\/\S+|ejemplo\/\S+/, ''), CASTELLANO, `en.${clave}`);
  }
  for (const [clave, valor] of Object.entries(TEXTOS.es)) {
    for (const frase of decir(valor)) assert.doesNotMatch(frase, INGLES, `es.${clave}`);
  }
});

test('fuera de textos.js no queda ninguna frase en el código', () => {
  for (const fichero of ['app.js', 'casa.js', 'hojas.js', 'medidas.js', 'memoria.js', 'palabras.js', 'pasatiempos.js', 'pdf.js']) {
    const codigo = leer(fichero).replace(/^\s*\/\/.*$/gm, '');
    for (const [literal] of codigo.matchAll(/'[^'\n]*'|`[^`]*`/g)) {
      if (literal.includes('sans-serif')) continue;
      assert.ok(!/[áéíóúñ¿¡«»“”]/.test(literal), `${fichero}: ${literal}`);
      assert.ok(!/[a-z]{2,} [a-z]{2,} [a-z]{2,}/i.test(literal.replace(/\$\{[^}]*\}/g, '')), `${fichero}: ${literal}`);
    }
  }
});

const etiquetas = html => [...html.replace(/<script>.*?<\/script>/gs, '').matchAll(/<(\/?[a-z0-9]+)([^>]*)>/g)].map(([, nombre, atributos]) => {
  const fijos = [...atributos.matchAll(/ (id|class|name|type|value|for|min|max|step|accept|hidden|checked|multiple|scope|aria-describedby|aria-labelledby|aria-live|role)(="[^"]*")?/g)];
  return [nombre, ...fijos.map(([todo]) => todo.trim())].join(' ');
});
const dichos = html => [
  ...html.replace(/<(script|style|head).*?<\/\1>/gs, '').replace(/<nav class="idiomas".*?<\/nav>/s, '').split(/<[^>]*>/).map(t => t.trim()).filter(Boolean),
  ...[...html.matchAll(/ (?:alt|aria-label|placeholder|title|download)="([^"]+)"/g)].map(([, t]) => t).filter(t => !['Español', 'English'].includes(t)),
  /<title>(.*?)<\/title>/.exec(html)[1], /name="description" content="(.*?)"/.exec(html)[1],
];

test('las dos páginas tienen las mismas piezas, cada una en su idioma', () => {
  const [es, en] = ['es', 'en'].map(i => leer(`${i}/index.html`));
  assert.match(es, /<html lang="es">/);
  assert.match(en, /<html lang="en">/);
  assert.deepEqual(etiquetas(en), etiquetas(es));
  assert.equal(dichos(en).length, dichos(es).length);
  for (const frase of dichos(en)) assert.doesNotMatch(frase, CASTELLANO);
  for (const frase of dichos(es)) assert.doesNotMatch(frase, INGLES);
});

test('los temas en inglés son otros doce, con palabras que caben y sin letras raras', () => {
  ponerIdioma('en');
  assert.deepEqual(TEMAS.en.map(t => t.id), TEMAS.es.map(t => t.id));
  for (const { id, nombre, palabras } of TEMAS.en) {
    assert.doesNotMatch(nombre, CASTELLANO);
    assert.equal(new Set(palabras).size, 12, id);
    for (let semilla = 0; semilla < 6; semilla++) {
      const { filas, descartadas, lado } = crearSopa({ palabras, semilla, vetadas: VETADAS.en });
      assert.deepEqual(descartadas, [], id);
      assert.ok(lado <= 11, `${id}: lado ${lado}`);
      assert.ok(filas.every(f => /^[A-Z]+$/.test(f)), `${id}: ${filas}`);
    }
  }
});

test('en inglés la ñ va como n, y las notas salen en inglés', () => {
  assert.equal(enCasillas('piñata'), 'PIÑATA');
  ponerIdioma('en');
  assert.equal(enCasillas('piñata'), 'PINATA');
  const { resumen, notas } = explicarPalabras([['Grandma Rose', 'piñata', 'extraordinary', 'on', 'sun', 'Sunday']]);
  assert.equal(resumen, '4 words added. You can have up to 12.');
  assert.deepEqual(notas.map(n => n.texto), [
    '“Grandma Rose” is hidden as one word, GRANDMAROSE.',
    '“piñata” is hidden as PINATA.',
    '“on” is too short. Words need at least three letters.',
    '“sun” was left out, because it could also be read inside “Sunday”.',
  ]);
});

test('las hojas en inglés no llevan nada en castellano', () => {
  ponerIdioma('en');
  const medir = (texto, puntos, negrita) => texto.length * puntos * (negrita ? 0.72 : 0.66);
  const carta = { ancho: 185.9 / 25.4, alto: 249.4 / 25.4 };
  const libro = crearCuaderno({ sopas: 12, sudokus: 5, listas: TEMAS.en, serie: 1 });
  const sueltas = [...TEMAS.en.map(lista => ({ tipo: 'sopa', lista })), { tipo: 'sudoku' }].map(pedido => crearHojaSuelta({ ...pedido, serie: 2 }));
  for (const cuaderno of [libro, ...sueltas]) {
    for (const hoja of repartirHojas(cuaderno, carta, medir)) {
      for (const { texto, puntos } of hoja.textos) {
        assert.doesNotMatch(texto, CASTELLANO);
        assert.ok(puntos >= 18, texto);
      }
      for (const { puntos } of hoja.rejillas) assert.ok(puntos >= 18);
    }
  }
});
