import { crearHojaSuelta, medirEnLienzo, pintarHoja, repartirHojas } from './hojas.js';
import { llevarAlOtroIdioma } from './memoria.js';
import { explicarPalabras, pintarNotas, separarPalabras } from './palabras.js';
import { crearPdf } from './pdf.js';
import { TEMAS } from './temas.js';
import { T, idioma } from './textos.js';

const formulario = document.querySelector('#hoja');
const { tipo, tema, palabras, folio: tamano } = formulario.elements;
const notas = document.querySelector('#notasHoja');
const estado = document.querySelector('#estadoHoja');
const pila = document.querySelector('#pila');
const folio = document.querySelector('#folioHoja');
const solucion = document.querySelector('#folioSolucion');
const imprimir = formulario.querySelector('button[type="submit"]');
const guardar = document.querySelector('#guardarHoja');
const otra = document.querySelector('#otraHoja');
const ver = document.querySelector('#verSolucion');
// El tamaño del papel al imprimir solo se puede cambiar con una regla de CSS.
const pagina = document.head.appendChild(document.createElement('style'));

const temas = TEMAS[idioma];
for (const { id, nombre } of temas) tema.add(new Option(nombre, id));
tema.add(new Option(T.misPalabras, 'propias'));
// El papel no: cada idioma empieza con el suyo.
llevarAlOtroIdioma(formulario, ['tipo', 'tema', 'palabras']);

// Milímetros. El margen es el mismo en los dos.
const FOLIOS = {
  a4: { ancho: 210, alto: 297, pagina: 'A4' },
  carta: { ancho: 215.9, alto: 279.4, pagina: 'letter' },
};
const margen = 15;
const mm = 72 / 25.4;
const nuevaSerie = () => 1 + Math.floor(Math.random() * 999999);
let serie = nuevaSerie();
let ultimo = 0;
let espera;
let pendiente;
let puesta = null;
let urls = [];
let porHacer = true;

const seVe = () => formulario.getClientRects().length > 0;
const propias = () => tipo.value === 'sopa' && tema.value === 'propias';

const leerLista = () => {
  if (!propias()) {
    if (notas.childNodes.length) notas.replaceChildren();
    return temas.find(t => t.id === tema.value);
  }
  const lista = separarPalabras(palabras.value);
  const explicacion = explicarPalabras([lista]);
  pintarNotas(notas, explicacion);
  return explicacion.entran ? { nombre: T.sopa, palabras: lista } : null;
};

const mostrarSolucion = mostrar => {
  pila.toggleAttribute('data-solucion', mostrar);
  ver.setAttribute('aria-pressed', String(mostrar));
  ver.textContent = mostrar ? T.verHoja : T.verSolucion;
};

const desactivar = valor => {
  for (const boton of [imprimir, guardar, otra, ver]) boton.disabled = valor;
};

const vaciar = (mensaje = '') => {
  pila.toggleAttribute('data-vacia', true);
  desactivar(true);
  estado.textContent = mensaje;
};

const describir = (titulo, datos) => (datos.pistas
  ? T.altSudoku(datos.pistas.filter(Boolean).length)
  : T.altSopa(titulo, datos.palabras.map(p => p.texto)));

const nombrePdf = titulo => titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf';

const cargar = async url => {
  const imagen = new Image();
  imagen.src = url;
  await imagen.decode();
};

const pintar = async (turno, lista) => {
  let nuevas = [];
  try {
    const sudoku = tipo.value === 'sudoku';
    if (!sudoku && !lista) return vaciar();
    const titulo = sudoku ? T.sudokuFacil : propias() ? T.sopa : `${T.sopa}. ${lista.nombre}`;
    const medidas = FOLIOS[tamano.value];
    const caja = { ancho: (medidas.ancho - 2 * margen) / 25.4, alto: (medidas.alto - 2 * margen) / 25.4 };
    let cuaderno, hojas;
    try {
      cuaderno = crearHojaSuelta({ tipo: tipo.value, lista, serie });
      hojas = repartirHojas(cuaderno, caja, medirEnLienzo());
    } catch {
      return vaciar(T.muchasLargas);
    }

    pila.setAttribute('aria-busy', 'true');
    const blobs = await Promise.all(hojas.map(hoja => pintarHoja(hoja, caja)));
    nuevas = blobs.map(blob => URL.createObjectURL(blob));
    // Se cargan fuera de la vista: así las dos páginas cambian a la vez y no se ve la solución de otra hoja.
    await Promise.all(nuevas.map(cargar));
    if (turno !== ultimo) return;

    [urls, nuevas] = [nuevas, urls];
    [folio.src, solucion.src] = urls;
    folio.alt = describir(titulo, cuaderno.pasatiempos[0].datos);
    solucion.alt = sudoku ? T.altSolucionSudoku : T.altSolucionSopa;
    pila.dataset.folio = tamano.value;
    pagina.textContent = `@page { size: ${medidas.pagina}; margin: 0; }`;
    pila.removeAttribute('data-vacia');
    mostrarSolucion(false);
    pila.dataset.vuelta = pila.dataset.vuelta === '1' ? '0' : '1';
    desactivar(false);
    await Promise.all([folio.decode(), solucion.decode()]);
    if (turno === ultimo) puesta = { blobs, titulo, medidas, nombre: sudoku ? 'sudoku.pdf' : nombrePdf(titulo) };
  } catch (error) {
    if (turno === ultimo) vaciar(error.message);
  } finally {
    for (const url of nuevas) URL.revokeObjectURL(url);
    if (turno === ultimo) {
      pila.removeAttribute('aria-busy');
      pendiente.resolve();
      pendiente = null;
    }
  }
};

const pedir = (lista, demorar = false) => {
  // Sin palabras no hay nada que esperar: la hoja se vacía ya, a la vez que lo dicen las notas.
  if (tipo.value === 'sopa' && !lista) demorar = false;
  const turno = ++ultimo;
  puesta = null;
  clearTimeout(espera);
  espera = null;
  // Quien espera para imprimir o guardar puede pasar al nuevo turno sin esperar al descartado.
  pendiente?.resolve();
  pendiente = null;
  porHacer = !seVe();
  if (porHacer || demorar) {
    pila.removeAttribute('aria-busy');
    if (!porHacer) espera = setTimeout(() => pedir(lista), 300);
    return;
  }
  pendiente = {};
  pendiente.promise = new Promise(resolve => { pendiente.resolve = resolve; });
  pintar(turno, lista);
};

const conHoja = async accion => {
  while (espera || pendiente) {
    if (espera) pedir(leerLista());
    if (pendiente) await pendiente.promise;
  }
  if (puesta && seVe()) accion(puesta);
};

const guardarPdf = async hoja => {
  const { titulo, nombre, blobs, medidas } = hoja;
  try {
    const pdf = await crearPdf(titulo);
    if (hoja !== puesta) return;
    for (const blob of blobs) {
      const datos = await blob.arrayBuffer();
      if (hoja !== puesta) return;
      const imagen = await pdf.embedPng(datos);
      if (hoja !== puesta) return;
      const hojaPdf = pdf.addPage([medidas.ancho * mm, medidas.alto * mm]);
      hojaPdf.drawImage(imagen, {
        x: margen * mm, y: margen * mm, width: (medidas.ancho - 2 * margen) * mm, height: (medidas.alto - 2 * margen) * mm,
      });
    }
    const bytes = await pdf.save();
    if (hoja !== puesta) return;
    const enlace = document.createElement('a');
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (hoja === puesta) estado.textContent = T.guardada(nombre);
  } catch (error) {
    if (hoja === puesta) estado.textContent = error.message;
  }
};

formulario.addEventListener('input', evento => {
  estado.textContent = '';
  const lista = leerLista();
  if (evento.target !== palabras) pedir(lista);
  else if (propias()) pedir(lista, true);
});

otra.addEventListener('click', () => {
  estado.textContent = '';
  const nueva = nuevaSerie();
  serie = nueva === serie ? serie % 999999 + 1 : nueva;
  pedir(leerLista());
});

ver.addEventListener('click', () => mostrarSolucion(!pila.hasAttribute('data-solucion')));
formulario.addEventListener('submit', evento => {
  evento.preventDefault();
  conHoja(() => window.print());
});
guardar.addEventListener('click', () => conHoja(guardarPdf));

// La primera hoja se hace al verse el formulario. Al arrancar, Safari aún no ha aplicado el #casa de la dirección.
new IntersectionObserver(([{ isIntersecting }]) => {
  if (porHacer && isIntersecting) pedir(leerLista());
}).observe(formulario);
