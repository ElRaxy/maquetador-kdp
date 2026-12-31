import {
  SANGRADO, MARGEN_TAPA, PPP_MINIMO, PAPELES, TAMANOS, buscarTamano, validarPaginas,
  cajaSegura, colocarImagen, cubrirCara, planPaginas, medidasPortada, pulgadasAPuntos, recortar,
} from './medidas.js';
import { crearCuaderno, medirEnLienzo, pintarHoja, repartirHojas } from './hojas.js';
import { llevarAlOtroIdioma } from './memoria.js';
import { crearPdf, esTransparente } from './pdf.js';
import { explicarPalabras, pintarNotas, separarPalabras } from './palabras.js';
import { TEMAS } from './temas.js';
import { T, idioma } from './textos.js';

const porId = id => document.getElementById(id);
const libro = porId('libro');
const campos = libro.elements;
const botones = libro.querySelectorAll('button');
const estado = porId('estado');
const errores = porId('errores');
const avisos = porId('avisos');
// Hacia arriba: redondeando, la portada podía quedarse en 299,99 ppp.
const px = v => Math.ceil(v * PPP_MINIMO - 1e-6);
const temas = TEMAS[idioma];

// Cada enlace del menú enseña una de las dos partes de la página, y el CSS decide cuál se ve.
function marcarVista() {
  for (const enlace of document.querySelectorAll('.partes a')) {
    const seVe = document.querySelector(`${enlace.hash} form`).getClientRects().length > 0;
    if (seVe) enlace.setAttribute('aria-current', 'true');
    else enlace.removeAttribute('aria-current');
  }
  // Al cambiar de idioma se sigue en la misma parte.
  for (const enlace of document.querySelectorAll('.idiomas a')) enlace.hash = location.hash;
}
addEventListener('load', marcarVista);
addEventListener('hashchange', marcarVista);

for (const enlace of document.querySelectorAll('.idiomas a')) {
  enlace.addEventListener('click', () => {
    try {
      localStorage.setItem('maquetador-kdp:idioma', enlace.lang);
    } catch {
      // Sin permiso para guardar, la próxima vez decidirá el idioma del navegador.
    }
  });
}

function opciones(select, lista, inicial) {
  for (const { id, nombre } of lista) {
    select.add(new Option(nombre, id, id === inicial, id === inicial));
  }
}

opciones(campos.tamano, TAMANOS.map(({ id, ancho, alto }) => ({ id, nombre: T.tamano(ancho, alto) })), '8.5x11');
opciones(campos.papel, PAPELES.map(({ id }) => ({ id, nombre: T.papeles[id] })), 'blanco');
opciones(campos.tema, [...temas, { id: 'propias', nombre: T.misPalabras }]);
llevarAlOtroIdioma(libro, ['sopas', 'sudokus', 'tema', 'serie', 'palabras', 'titulo', 'autor']);

const medir = medirEnLienzo();
let ultimoCuaderno = {};

function listasDePalabras() {
  const { value } = campos.tema;
  if (value === 'todos') return temas;
  if (value !== 'propias') return [temas.find(({ id }) => id === value)];
  const palabras = separarPalabras(campos.palabras.value);
  if (!palabras.length) throw new Error(T.sinPalabrasLibro);
  // Trece palabras son dos listas de siete y seis, no una de doce y otra de una.
  const cuantas = Math.ceil(palabras.length / 12);
  return Array.from({ length: cuantas },
    (_, i) => ({ nombre: T.sopa, palabras: palabras.filter((_, j) => j % cuantas === i) }));
}

function leerCuaderno() {
  const sopas = campos.sopas.valueAsNumber || 0;
  const sudokus = campos.sudokus.valueAsNumber || 0;
  for (const campo of [campos.sopas, campos.sudokus, campos.serie]) {
    if (!campo.checkValidity()) {
      throw new Error(T.numeroEntre(campo.labels[0].firstChild.textContent.trim(), campo.min, campo.max));
    }
  }
  if (!sopas && !sudokus) return null;
  const pedido = { sopas, sudokus, listas: sopas ? listasDePalabras() : [], serie: campos.serie.value || '1' };
  const clave = JSON.stringify(pedido);
  if (ultimoCuaderno.clave !== clave) ultimoCuaderno = { clave, cuaderno: crearCuaderno(pedido) };
  return ultimoCuaderno.cuaderno;
}

function contarFicheros() {
  for (const campo of [campos.dibujos, campos.portada, campos.contra]) {
    const { length, 0: primero } = campo.files;
    campo.nextElementSibling.lastElementChild.textContent = length > 1 ? T.ficheros(length) : primero?.name ?? T.sinFichero;
  }
}
contarFicheros();
libro.addEventListener('change', contarFicheros);

function contarPaginas() {
  const n = campos.dibujos.files.length;
  try {
    const cuaderno = leerCuaderno();
    if (!n && !cuaderno) return;
    const tamano = buscarTamano(campos.tamano.value);
    let paginas = 0;
    // El margen crece con las páginas, y con otro margen pueden cambiar las hojas de soluciones.
    for (let vuelta = 0; vuelta < (cuaderno ? 3 : 1); vuelta++) {
      const hojas = cuaderno ? repartirHojas(cuaderno, cajaSegura(tamano, Math.max(24, paginas), 1), medir) : [];
      paginas = planPaginas(n, campos.blanco.checked, null, hojas.length).length;
    }
    campos.paginas.value = paginas;
  } catch {
    // El motivo sale al generar; mientras se escribe, no.
  }
}

for (const campo of ['dibujos', 'blanco', 'sopas', 'sudokus', 'tema', 'serie', 'palabras', 'tamano']) {
  campos[campo].addEventListener('change', contarPaginas);
}

function explicarLasMias() {
  const nodo = porId('notasLibro');
  if (campos.tema.value !== 'propias' || !separarPalabras(campos.palabras.value).length) return nodo.replaceChildren();
  pintarNotas(nodo, explicarPalabras(listasDePalabras().map(({ palabras }) => palabras)));
}

campos.tema.addEventListener('change', explicarLasMias);
campos.palabras.addEventListener('input', explicarLasMias);
contarPaginas();
explicarLasMias();

// Un PDF hecho con otras medidas podría acabar en KDP: al cambiar algo del libro, lo generado se retira.
let cambios = 0;
libro.addEventListener('input', () => {
  cambios++;
  if (porId('medidas').hidden) return;
  limpiarResultado();
  estado.textContent = T.caducado;
});

function anotar(lista, mensaje) {
  const li = document.createElement('li');
  li.textContent = mensaje;
  lista.append(li);
}

const mostrarError = mensaje => anotar(errores, mensaje);

// El navegador entrega los ficheros en el orden en que se marcaron. Por nombre, el 2 va antes que el 10.
function dibujosEnOrden() {
  return Array.from(campos.dibujos.files)
    .sort((a, b) => a.name.localeCompare(b.name, T.locale, { numeric: true }));
}

function leerLibro(accion) {
  const tamano = buscarTamano(campos.tamano.value);
  const papel = campos.papel.value;
  const paginas = campos.paginas.valueAsNumber;
  const dibujos = accion === 'portada' ? [] : dibujosEnOrden();
  const portada = accion === 'interior' ? null : campos.portada.files[0];
  const contra = accion === 'interior' ? null : campos.contra.files[0];
  let plan;
  let hojas = [];

  if (Number.isFinite(paginas)) {
    validarPaginas(tamano, papel, paginas).forEach(mostrarError);
    if (accion === 'portada' && paginas % 2 !== 0) {
      mostrarError(T.objetivoPar(paginas));
    }
  } else if (accion === 'portada' || dibujos.length || campos.sopas.valueAsNumber || campos.sudokus.valueAsNumber) {
    mostrarError(T.faltanPaginas);
  }

  if (accion !== 'portada') {
    try {
      const cuaderno = leerCuaderno();
      // Sin un número de páginas que valga no se sabe el margen, y sin él no se pueden repartir las hojas.
      if (cuaderno && errores.childElementCount) return null;
      if (cuaderno) {
        hojas = repartirHojas(cuaderno, cajaSegura(tamano, paginas, 1), medir);
      }
      plan = planPaginas(dibujos.length, campos.blanco.checked, Number.isNaN(paginas) ? null : paginas, hojas.length);
    } catch (error) {
      mostrarError(error.message);
    }
  }
  if (accion !== 'interior' && !portada) {
    mostrarError(T.faltaPortada);
  }
  for (const archivo of [...dibujos, portada, contra]) {
    if (archivo && !['image/png', 'image/jpeg'].includes(archivo.type)) {
      mostrarError(T.noEsImagen(archivo.name));
    }
  }
  if (errores.childElementCount) return null;

  return {
    tamano, papel, paginas, dibujos, hojas, plan, portada, contra,
    m: medidasPortada(tamano, papel, paginas),
    titulo: campos.titulo.value.trim(),
    autor: campos.autor.value.trim(),
    fondo: campos.fondo.value,
    tinta: campos.tinta.value,
  };
}

function lienzo(ancho, alto) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  // Si el lienzo pasa del máximo del navegador, algunos no avisan: se queda vacío y la portada saldría en blanco.
  ctx?.fillRect(ancho - 1, alto - 1, 1, 1);
  if (!ctx?.getImageData(ancho - 1, alto - 1, 1, 1).data[3]) {
    throw new Error(T.lienzoGrande(ancho, alto));
  }
  ctx.clearRect(ancho - 1, alto - 1, 1, 1);
  return ctx;
}

async function conImagen(archivo, dibujar, opciones = {}) {
  const imagen = await createImageBitmap(archivo, opciones);
  try {
    dibujar(imagen);
  } finally {
    imagen.close();
  }
}

function guia(ctx, color, x, y, ancho, alto) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(color === '#080' ? [8, 5] : []);
  ctx.strokeRect(x, y, ancho, alto);
}

const aBlob = (canvas, ...formato) => new Promise(resolve => canvas.toBlob(resolve, ...formato));

// KDP pide los dibujos sin transparencias.
async function sobreBlanco(archivo) {
  let ctx;
  await conImagen(archivo, imagen => {
    ctx = lienzo(imagen.width, imagen.height);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, imagen.width, imagen.height);
    ctx.drawImage(imagen, 0, 0);
  });
  return (await aBlob(ctx.canvas, 'image/png')).arrayBuffer();
}

const anchoPagina = 360;

async function previsualizarPagina(ctx, tamano, numero, caja, archivo, dibujo) {
  const escala = anchoPagina / tamano.ancho;
  const enLienzo = r => [
    (numero - 1) * anchoPagina + r.x * escala,
    (tamano.alto - r.y - r.alto) * escala,
    r.ancho * escala,
    r.alto * escala,
  ];
  if (dibujo) {
    await conImagen(archivo, imagen => ctx.drawImage(imagen, ...enLienzo(dibujo)), { imageOrientation: 'none' });
  }
  guia(ctx, '#d00', ...enLienzo({ x: 0, y: 0, ...tamano }));
  guia(ctx, '#080', ...enLienzo(caja));
}

async function generarInterior(datos) {
  const { tamano, dibujos, hojas, plan } = datos;
  const pdf = await crearPdf();
  const previa = lienzo(2 * anchoPagina, Math.round(anchoPagina * tamano.alto / tamano.ancho));
  previa.imageSmoothingQuality = 'high';
  previa.fillStyle = '#fff';
  previa.fillRect(0, 0, previa.canvas.width, previa.canvas.height);
  const pequenos = [];
  let ppp = Infinity;

  // Cada índice aparece una sola vez en el plan.
  for (const [posicion, entrada] of plan.entries()) {
    const numero = posicion + 1;
    const pagina = pdf.addPage([pulgadasAPuntos(tamano.ancho), pulgadasAPuntos(tamano.alto)]);
    const caja = cajaSegura(tamano, plan.length, numero);
    const archivo = entrada.tipo === 'pasatiempo' ? await pintarHoja(hojas[entrada.indice], caja) : dibujos[entrada.indice];
    let r;
    if (archivo) {
      let bytes = await archivo.arrayBuffer();
      if (entrada.tipo === 'dibujo' && archivo.type === 'image/png' && esTransparente(bytes)) {
        bytes = await sobreBlanco(archivo).catch(() => { throw new Error(T.imagenRota(archivo.name)); });
      }
      const img = await (archivo.type === 'image/png' ? pdf.embedPng(bytes) : pdf.embedJpg(bytes))
        .catch(() => { throw new Error(T.imagenRota(archivo.name)); });
      r = colocarImagen(caja, img.width, img.height);
      if (entrada.tipo === 'dibujo') ppp = Math.min(ppp, r.ppp);
      if (r.llena < 0.8) pequenos.push(archivo.name);
      pagina.drawImage(img, {
        x: pulgadasAPuntos(r.x), y: pulgadasAPuntos(r.y),
        width: pulgadasAPuntos(r.ancho), height: pulgadasAPuntos(r.alto),
      });
      await img.embed();
    }
    if (numero <= 2) {
      await previsualizarPagina(previa, tamano, numero, caja, archivo, r);
    }
  }
  if (pequenos.length) {
    const hueco = cajaSegura(tamano, plan.length, 1);
    anotar(avisos, T.pocosPixeles(pequenos.slice(0, 3), Math.max(0, pequenos.length - 3), px(hueco.ancho), px(hueco.alto)));
  }
  return { bytes: await pdf.save(), previa: previa.canvas.toDataURL('image/png'), ppp };
}

function avisarCara(archivo, imagen, cara) {
  const { ppp, recorteX, recorteY } = cubrirCara(cara, imagen.width, imagen.height);
  const recorte = Math.max(recorteX, recorteY);
  // Un píxel de redondeo no es un aviso.
  if (ppp > PPP_MINIMO - 0.5 && recorte < 2 / PPP_MINIMO) return;
  anotar(avisos, T.caraAjustada({
    nombre: archivo.name, ancho: imagen.width, alto: imagen.height,
    anchoCara: px(cara.ancho), altoCara: px(cara.alto), ppp: Math.floor(ppp),
  }));
}

function cubrir(ctx, imagen, rect) {
  // Redondear los bordes compartidos evita huecos de un píxel junto al lomo.
  const x = px(rect.x);
  const y = px(rect.y);
  const ancho = px(rect.x + rect.ancho) - x;
  const alto = px(rect.y + rect.alto) - y;
  ctx.drawImage(imagen, ...recortar(imagen, ancho, alto), x, y, ancho, alto);
}

function rotularLomo(ctx, zona, texto, tinta) {
  const altoMax = zona.ancho * PPP_MINIMO * 0.7;
  const largoMax = zona.alto * PPP_MINIMO;
  function cabe(tamano) {
    ctx.font = `bold ${tamano}px system-ui, sans-serif`;
    const metrica = ctx.measureText(texto);
    const alto = metrica.actualBoundingBoxAscent + metrica.actualBoundingBoxDescent;
    const largo = metrica.actualBoundingBoxLeft + metrica.actualBoundingBoxRight;
    return alto <= altoMax && Math.max(largo, metrica.width) <= largoMax;
  }

  let fuente = px(0.5);
  if (!cabe(fuente)) {
    let limite = fuente;
    fuente = 7 * PPP_MINIMO / pulgadasAPuntos(1);
    if (!cabe(fuente)) return false;
    while (limite - fuente > 0.01) {
      const medio = (fuente + limite) / 2;
      if (cabe(medio)) fuente = medio;
      else limite = medio;
    }
  }

  ctx.save();
  ctx.translate(px(zona.x + zona.ancho / 2), px(zona.y + zona.alto / 2));
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = tinta;
  ctx.font = `bold ${fuente}px system-ui, sans-serif`;
  const m = ctx.measureText(texto);
  ctx.fillText(texto, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
    (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  ctx.restore();
  return true;
}

function previsualizarPortada(original, m, tamano) {
  const escala = 1200 / m.ancho;
  const ctx = lienzo(1200, Math.round(m.alto * escala));
  ctx.drawImage(original, 0, 0, ctx.canvas.width, ctx.canvas.height);
  const rect = (color, x, y, ancho, alto) =>
    guia(ctx, color, x * escala, y * escala, ancho * escala, alto * escala);
  rect('#d00', SANGRADO, SANGRADO, m.ancho - 2 * SANGRADO, m.alto - 2 * SANGRADO);
  ctx.strokeStyle = '#06c';
  ctx.beginPath();
  for (const x of [m.lomoRect.x, m.lomoRect.x + m.lomo]) {
    ctx.moveTo(x * escala, 0);
    ctx.lineTo(x * escala, ctx.canvas.height);
  }
  ctx.stroke();
  for (const x of [SANGRADO, m.portada.x]) {
    rect('#080', x + MARGEN_TAPA, SANGRADO + MARGEN_TAPA,
      tamano.ancho - 2 * MARGEN_TAPA, tamano.alto - 2 * MARGEN_TAPA);
  }
  const b = m.codigoBarras;
  rect('#e80', b.x, b.y, b.ancho, b.alto);
  ctx.fillStyle = '#e80';
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(T.codigoBarras, (b.x + b.ancho / 2) * escala,
    (b.y + b.alto / 2) * escala, b.ancho * escala - 6);
  return ctx.canvas.toDataURL('image/png');
}

async function generarPortada(datos) {
  const { m, tamano, fondo, tinta, titulo, autor, portada, contra } = datos;
  const ctx = lienzo(px(m.ancho), px(m.alto));
  const { canvas } = ctx;
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [archivo, cara] of [[contra, m.contra], [portada, m.portada]]) {
    if (!archivo) continue;
    await conImagen(archivo, imagen => {
      cubrir(ctx, imagen, cara);
      avisarCara(archivo, imagen, cara);
    });
  }

  const l = m.lomoRect;
  ctx.fillRect(px(l.x), px(l.y), px(l.x + l.ancho) - px(l.x), px(l.alto));
  const texto = [titulo, autor].filter(Boolean).join(' · ');
  const rotular = m.textoLomo && Boolean(texto);
  const rotulado = rotular && rotularLomo(ctx, m.zonaTextoLomo, texto, tinta);

  const jpeg = await aBlob(canvas, 'image/jpeg', 0.95);
  if (!jpeg) throw new Error(T.sinExportar);
  const pdf = await crearPdf();
  const imagen = await pdf.embedJpg(await jpeg.arrayBuffer());
  const width = pulgadasAPuntos(m.ancho);
  const height = pulgadasAPuntos(m.alto);
  const pagina = pdf.addPage([width, height]);
  pagina.drawImage(imagen, { x: 0, y: 0, width, height });
  return {
    bytes: await pdf.save(),
    previa: previsualizarPortada(canvas, m, tamano),
    noCabe: rotular && !rotulado,
  };
}

function mostrarMedidas({ tamano, papel, paginas, m }, interior, portada) {
  porId('elegir').textContent = T.elegir(T.papeles[papel], T.medida(tamano.ancho, tamano.alto));
  porId('total').textContent = paginas;
  porId('margen').textContent = T.pulgadasYMm(cajaSegura(tamano, paginas, 1).x);
  porId('lomo').textContent = T.pulgadasYMm(m.lomo);
  porId('cubierta').textContent = T.medidaYMm(m.ancho, m.alto);
  porId('textoLomo').textContent = portada?.noCabe ? T.lomoNoCabe : m.textoLomo ? T.lomoSi : T.lomoNo;
  porId('ppp').textContent = !interior ? T.sinInterior
    : interior.ppp === Infinity ? T.sinDibujos : T.ppp(Math.floor(interior.ppp + 1e-6));
  porId('medidas').hidden = false;
}

function limpiarResultado() {
  errores.replaceChildren();
  avisos.replaceChildren();
  estado.textContent = '';
  porId('medidas').hidden = true;
  for (const tipo of ['Interior', 'Portada']) {
    const enlace = porId('descarga' + tipo);
    if (!enlace.hidden) {
      URL.revokeObjectURL(enlace.href);
      enlace.hidden = true;
      enlace.href = '#kdp';
    }
    porId('previa' + tipo).closest('figure').hidden = true;
  }
}

function publicar(tipo, resultado) {
  const enlace = porId('descarga' + tipo);
  enlace.href = URL.createObjectURL(new Blob([resultado.bytes], { type: 'application/pdf' }));
  enlace.hidden = false;
  const imagen = porId('previa' + tipo);
  imagen.src = resultado.previa;
  imagen.closest('figure').hidden = false;
}

async function ficheroDeEjemplo(ruta) {
  const respuesta = await fetch(new URL(`ejemplo/${ruta}`, import.meta.url));
  if (!respuesta.ok) throw new Error(T.faltaEjemplo(ruta));
  return new File([await respuesta.blob()], ruta.split('/').pop(), { type: 'image/png' });
}

async function ponerFicheros(campo, rutas) {
  const lista = new DataTransfer();
  for (const fichero of await Promise.all(rutas.map(ficheroDeEjemplo))) lista.items.add(fichero);
  campos[campo].files = lista.files;
  contarFicheros();
}

porId('ejemplo').addEventListener('click', async ({ currentTarget }) => {
  limpiarResultado();
  estado.textContent = T.cargandoEjemplo;
  currentTarget.disabled = true;
  try {
    await Promise.all([
      ponerFicheros('dibujos', Array.from({ length: 12 }, (_, i) => `dibujos/${String(i + 1).padStart(2, '0')}.png`)),
      ponerFicheros('portada', [T.portadaEjemplo]),
      ponerFicheros('contra', [T.contraEjemplo]),
    ]);
    campos.sopas.value = 0;
    campos.sudokus.value = 0;
    campos.blanco.checked = true;
    campos.tamano.value = '8.5x11';
    campos.papel.value = 'blanco';
    campos.fondo.value = '#fcf5e3';
    campos.titulo.value = T.tituloEjemplo;
    campos.autor.value = T.autorEjemplo;
    contarPaginas();
    libro.requestSubmit(libro.querySelector('[value="ambos"]'));
  } catch (error) {
    limpiarResultado();
    mostrarError(T.ejemploRoto(error.message));
  } finally {
    currentTarget.disabled = false;
  }
});

porId('ejemploPasatiempos').addEventListener('click', () => {
  for (const campo of ['dibujos', 'portada', 'contra']) campos[campo].value = '';
  contarFicheros();
  campos.sopas.value = 10;
  campos.sudokus.value = 8;
  campos.tema.value = 'todos';
  campos.tamano.value = idioma === 'es' ? '8.27x11.69' : '8.5x11';
  campos.papel.value = 'blanco';
  campos.titulo.value = T.tituloPasatiempos;
  campos.autor.value = T.autorEjemplo;
  contarPaginas();
  libro.requestSubmit(libro.querySelector('[value="interior"]'));
});

libro.addEventListener('submit', async event => {
  event.preventDefault();
  limpiarResultado();
  try {
    const accion = event.submitter.value;
    const datos = leerLibro(accion);
    if (!datos) return;

    const inicio = performance.now();
    const pedido = cambios;
    estado.textContent = T.generando;
    for (const boton of botones) boton.disabled = true;

    const interior = datos.plan ? await generarInterior(datos) : null;
    const portada = datos.portada ? await generarPortada(datos) : null;
    if (pedido !== cambios) {
      limpiarResultado();
      estado.textContent = T.caducado;
      return;
    }
    mostrarMedidas(datos, interior, portada);
    if (interior) publicar('Interior', interior);
    if (portada) publicar('Portada', portada);

    estado.textContent = T.enSegundos(T.generado[accion], T.segundos((performance.now() - inicio) / 1000));
  } catch (error) {
    limpiarResultado();
    mostrarError(T.noGenerado(error?.message || T.errorDesconocido));
  } finally {
    for (const boton of botones) boton.disabled = false;
    porId('resultado').scrollIntoView();
  }
});
