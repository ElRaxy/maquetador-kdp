import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TAMANOS,
  buscarTamano,
  cajaSegura,
  colocarImagen,
  cubrirCara,
  grosorLomo,
  margenInterior,
  medidasPortada,
  planPaginas,
  pulgadasAMm,
  pulgadasAPuntos,
  recortar,
  validarPaginas,
} from '../medidas.js';

function cerca(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) <= tol, `Se esperaba ${b} ± ${tol}, se obtuvo ${a}`);
}

test('grosor de lomo de 100 páginas en los cuatro papeles', () => {
  const blanco = grosorLomo(100, 'blanco');
  cerca(blanco, 0.2252);
  cerca(Math.round(pulgadasAMm(blanco) * 100) / 100, 5.72);
  cerca(grosorLomo(100, 'crema'), 0.25);
  cerca(grosorLomo(100, 'color-premium'), 0.2347);
  cerca(grosorLomo(100, 'color-estandar'), 0.2252);
});

test('medidas de portada de 8,5 × 11 y umbral del texto de lomo', () => {
  const tamano = buscarTamano('8.5x11');
  const cubierta = medidasPortada(tamano, 'blanco', 102);
  cerca(cubierta.ancho, 0.125 + 8.5 + 102 * 0.002252 + 8.5 + 0.125);
  cerca(cubierta.alto, 11.25);
  assert.equal(cubierta.textoLomo, true);
  assert.equal(medidasPortada(tamano, 'blanco', 78).textoLomo, false);
  assert.equal(medidasPortada(tamano, 'blanco', 80).textoLomo, true);
});

test('mismas medidas que un libro de 106 páginas aceptado por KDP', () => {
  // Interior de 612 × 792 pt sin sangrado, tapa de 1259,19 × 810 pt.
  const tamano = buscarTamano('8.5x11');
  cerca(pulgadasAPuntos(tamano.ancho), 612);
  cerca(pulgadasAPuntos(tamano.alto), 792);
  const tapa = medidasPortada(tamano, 'blanco', 106);
  cerca(pulgadasAPuntos(tapa.ancho), 1259.19, 0.01);
  cerca(pulgadasAPuntos(tapa.alto), 810);
});

test('margen interior en los bordes de los tramos', () => {
  cerca(margenInterior(24), 0.375);
  cerca(margenInterior(150), 0.375);
  cerca(margenInterior(151), 0.5);
  cerca(margenInterior(300), 0.5);
  cerca(margenInterior(301), 0.625);
  cerca(margenInterior(828), 0.875);
  assert.throws(() => margenInterior(23), /23/);
  assert.throws(() => margenInterior(829), /829/);
});

test('caja segura en páginas impar y par de 8,5 × 11 con 102 páginas', () => {
  const tamano = buscarTamano('8.5x11');
  const impar = cajaSegura(tamano, 102, 1);
  cerca(impar.x, 0.375);
  cerca(impar.y, 0.375);
  cerca(impar.ancho, 8.5 - 0.75);
  cerca(impar.alto, 11 - 0.75);
  cerca(cajaSegura(tamano, 102, 2).x, 0.375);
  // Con más páginas crece solo el margen del lomo, que cambia de lado en cada cara de la hoja.
  cerca(cajaSegura(tamano, 200, 1).x, 0.5);
  cerca(cajaSegura(tamano, 200, 2).x, 0.375);
  cerca(cajaSegura(tamano, 200, 2).ancho, 8.5 - 0.5 - 0.375);
});

test('imágenes centradas dentro de la caja según su resolución', () => {
  const caja = cajaSegura(buscarTamano('8.5x11'), 102, 1);
  const { x, y, ancho, alto, ppp, llena } = colocarImagen(caja, 2250, 2893);
  cerca(ancho, 7.5);
  assert.ok(ppp >= 300 - 1e-9);
  cerca(x - caja.x, caja.x + caja.ancho - (x + ancho));
  cerca(y - caja.y, caja.y + caja.alto - (y + alto));
  cerca(llena, 7.5 / 7.75);

  const grande = colocarImagen(caja, 6000, 6000);
  cerca(grande.ancho, caja.ancho);
  cerca(grande.alto, caja.ancho);
  assert.ok(grande.alto <= caja.alto);
  assert.ok(grande.ppp > 300);
  cerca(grande.llena, 1);

  const pequena = colocarImagen(caja, 1000, 1286);
  cerca(pequena.ppp, 300);
  assert.ok(pequena.llena < 0.5);
});

test('una cara de la tapa con y sin sangrado', () => {
  const { portada } = medidasPortada(buscarTamano('8.5x11'), 'blanco', 106);
  const justa = cubrirCara(portada, 2588, 3375);
  assert.ok(justa.ppp > 299.5);
  assert.ok(justa.recorteX < 0.001 && justa.recorteY < 1e-9);
  // Hecha al tamaño del libro cortado, 8,5 × 11 in a 300 ppp: hay que ampliarla para llegar al sangrado.
  const sinSangrado = cubrirCara(portada, 2550, 3300);
  assert.equal(Math.floor(sinSangrado.ppp), 293);
  cerca(sinSangrado.recorteX, (2550 * 11.25 / 3300 - 8.625) / 2);
  cerca(sinSangrado.recorteY, 0);
});

test('plan de páginas con intercalado, paridad y relleno final', () => {
  const intercaladas = planPaginas(50, true);
  assert.equal(intercaladas.length, 100);
  for (let indice = 0; indice < 50; indice += 1) {
    assert.deepEqual(intercaladas[2 * indice], { tipo: 'dibujo', indice });
    assert.deepEqual(intercaladas[2 * indice + 1], { tipo: 'blanco' });
  }
  const redondeadas = planPaginas(3, false);
  assert.equal(redondeadas.length, 4);
  assert.deepEqual(redondeadas.at(-1), { tipo: 'blanco' });
  const rellenadas = planPaginas(50, true, 108);
  assert.equal(rellenadas.length, 108);
  assert.throws(() => planPaginas(50, true, 110), /blanco/);
  assert.deepEqual(rellenadas.slice(0, 100), intercaladas);
  assert.ok(rellenadas.slice(100).every((pagina) => pagina.tipo === 'blanco'));
  assert.throws(() => planPaginas(50, true, 112), /blanco/);
  assert.throws(() => planPaginas(50, true, 101), /par/);
  assert.throws(() => planPaginas(50, true, 90), /90/);
});

test('los pasatiempos van seguidos detrás de los dibujos', () => {
  const tipos = plan => plan.map(({ tipo, indice }) => `${tipo[0]}${indice ?? ''}`).join(' ');
  assert.equal(tipos(planPaginas(2, true, null, 3)), 'd0 b d1 b p0 p1 p2 b');
  assert.equal(tipos(planPaginas(3, false, null, 2)), 'd0 d1 d2 p0 p1 b');
  assert.equal(tipos(planPaginas(0, true, null, 4)), 'p0 p1 p2 p3');
  assert.equal(planPaginas(0, true, 34, 24).length, 34);
  assert.throws(() => planPaginas(0, true, 36, 24), /12 páginas en blanco/);
  assert.throws(() => planPaginas(0, true), /algún dibujo o pide algún pasatiempo/);
});

test('validación del rango de páginas y de la disponibilidad del papel', () => {
  const tamano = buscarTamano('8.5x11');
  assert.equal(validarPaginas(tamano, 'blanco', 20).length, 1);
  assert.equal(validarPaginas(tamano, 'blanco', 600).length, 1);
  assert.deepEqual(validarPaginas(tamano, 'blanco', 102), []);
  assert.equal(validarPaginas(buscarTamano('8.27x11.69'), 'color-estandar', 102).length, 1);
});

test('la tabla contiene 16 tamaños con identificadores únicos', () => {
  assert.equal(TAMANOS.length, 16);
  assert.equal(new Set(TAMANOS.map(({ id }) => id)).size, 16);
});

test('el trozo de imagen que llena una cara nunca se sale de la imagen', () => {
  // Con 8,27 × 11,69 in y esta portada, el alto salía 3375,0000000000005 y Safari dejaba la cara en blanco.
  for (const { ancho, alto } of TAMANOS) {
    for (const imagen of [{ width: 2588, height: 3375 }, { width: 3000, height: 1000 }, { width: 1, height: 1 }]) {
      const hueco = [Math.ceil((ancho + 0.125) * 300), Math.ceil((alto + 0.25) * 300)];
      const [x, y, w, h] = recortar(imagen, ...hueco);
      assert.ok(x >= 0 && y >= 0 && x + w <= imagen.width && y + h <= imagen.height, `${ancho} × ${alto}: ${[x, y, w, h]}`);
      cerca(w / h, hueco[0] / hueco[1], 1e-9);
      cerca(Math.max(w / imagen.width, h / imagen.height), 1);
    }
  }
});
