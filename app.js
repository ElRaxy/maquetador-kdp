import { PDFDocument } from './vendor/pdf-lib.esm.min.js';
import {
  SANGRADO, MARGEN_TAPA, PPP_MINIMO, PAPELES, TAMANOS, buscarTamano, buscarPapel, validarPaginas,
  cajaSegura, colocarImagen, cubrirCara, planPaginas, medidasPortada, pulgadasAPuntos, pulgadasAMm,
} from './medidas.js';

const porId = id => document.getElementById(id);
const libro = porId('libro');
const campos = libro.elements;
const botones = libro.querySelectorAll('button');
const estado = porId('estado');
const errores = porId('errores');
const avisos = porId('avisos');
const px = v => Math.round(v * PPP_MINIMO);
const decimal = (n, decimales) => n.toFixed(decimales).replace('.', ',');

function opciones(select, lista, inicial) {
  for (const { id, nombre } of lista) {
    select.add(new Option(nombre, id, id === inicial, id === inicial));
  }
}

opciones(campos.tamano, TAMANOS, '8.5x11');
opciones(campos.papel, PAPELES, 'blanco');

function contarPaginas() {
  const n = campos.dibujos.files.length;
  if (n) campos.paginas.value = planPaginas(n, campos.blanco.checked).length;
}

campos.dibujos.addEventListener('change', contarPaginas);
campos.blanco.addEventListener('change', contarPaginas);

function anotar(lista, mensaje) {
  const li = document.createElement('li');
  li.textContent = mensaje;
  lista.append(li);
}

const mostrarError = mensaje => anotar(errores, mensaje);

// El navegador entrega los ficheros en el orden en que se marcaron. Por nombre, el 2 va antes que el 10.
function dibujosEnOrden() {
  return Array.from(campos.dibujos.files)
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}

function leerLibro(accion) {
  const tamano = buscarTamano(campos.tamano.value);
  const papel = campos.papel.value;
  const paginas = campos.paginas.valueAsNumber;
  const dibujos = accion === 'portada' ? [] : dibujosEnOrden();
  const portada = accion === 'interior' ? null : campos.portada.files[0];
  const contra = accion === 'interior' ? null : campos.contra.files[0];
  let plan;

  if (Number.isFinite(paginas)) {
    validarPaginas(tamano, papel, paginas).forEach(mostrarError);
    if (accion === 'portada' && paginas % 2 !== 0) {
      mostrarError('El número de páginas debe ser entero y par.');
    }
  } else {
    mostrarError('Indica el número de páginas.');
  }

  if (accion !== 'portada') {
    try {
      plan = planPaginas(dibujos.length, campos.blanco.checked, Number.isNaN(paginas) ? null : paginas);
    } catch (error) {
      mostrarError(error.message);
    }
  }
  if (accion !== 'interior' && !portada) {
    mostrarError('Selecciona una imagen de portada (frontal).');
  }
  for (const archivo of [...dibujos, portada, contra]) {
    if (archivo && !['image/png', 'image/jpeg'].includes(archivo.type)) {
      mostrarError(`El archivo «${archivo.name}» debe ser PNG o JPG.`);
    }
  }
  if (errores.childElementCount) return null;

  return {
    tamano, papel, paginas, dibujos, plan, portada, contra,
    m: medidasPortada(tamano, papel, paginas),
    titulo: campos.titulo.value.trim(),
    autor: campos.autor.value.trim(),
    fondo: campos.fondo.value,
    tinta: campos.tinta.value,
  };
}

async function crearPdf({ titulo, autor }, tipo) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(titulo || tipo);
  pdf.setAuthor(autor);
  pdf.setCreator('Maquetador KDP');
  pdf.setProducer('Maquetador KDP');
  return pdf;
}

function lienzo(ancho, alto) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  // Si el lienzo pasa del máximo del navegador, algunos no avisan: se queda vacío y la portada saldría en blanco.
  ctx?.fillRect(ancho - 1, alto - 1, 1, 1);
  if (!ctx?.getImageData(ancho - 1, alto - 1, 1, 1).data[3]) {
    throw new Error('Este navegador no puede con una imagen de '
      + `${ancho} × ${alto} px. Ábrelo en un ordenador o elige un tamaño de libro más pequeño.`);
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
  const { tamano, dibujos, plan } = datos;
  const pdf = await crearPdf(datos, 'Interior');
  const previa = lienzo(2 * anchoPagina, Math.round(anchoPagina * tamano.alto / tamano.ancho));
  previa.fillStyle = '#fff';
  previa.fillRect(0, 0, previa.canvas.width, previa.canvas.height);
  const pequenos = [];
  let ppp = Infinity;

  // Cada índice de dibujo aparece una sola vez en el plan.
  for (const [posicion, entrada] of plan.entries()) {
    const numero = posicion + 1;
    const pagina = pdf.addPage([pulgadasAPuntos(tamano.ancho), pulgadasAPuntos(tamano.alto)]);
    const caja = cajaSegura(tamano, plan.length, numero);
    const archivo = dibujos[entrada.indice];
    let r;
    if (entrada.tipo === 'dibujo') {
      const bytes = await archivo.arrayBuffer();
      const img = await (archivo.type === 'image/png' ? pdf.embedPng(bytes) : pdf.embedJpg(bytes))
        .catch(() => { throw new Error(`«${archivo.name}» no es un PNG o JPG válido.`); });
      r = colocarImagen(caja, img.width, img.height);
      ppp = Math.min(ppp, r.ppp);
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
    const nombres = pequenos.slice(0, 3).join(', ') + (pequenos.length > 3 ? ` y ${pequenos.length - 3} más` : '');
    anotar(avisos, `Con pocos píxeles, salen pequeños en la página: ${nombres}. `
      + `Para llenarla a ${PPP_MINIMO} ppp hacen falta unos ${px(hueco.ancho)} × ${px(hueco.alto)} px.`);
  }
  return { bytes: await pdf.save(), previa: previa.canvas.toDataURL('image/png'), ppp };
}

function avisarCara(archivo, imagen, cara) {
  const { ppp, recorteX, recorteY } = cubrirCara(cara, imagen.width, imagen.height);
  const recorte = Math.max(recorteX, recorteY);
  // Un píxel de redondeo no es un aviso.
  if (ppp > PPP_MINIMO - 0.5 && recorte < 2 / PPP_MINIMO) return;
  anotar(avisos, `«${archivo.name}» mide ${imagen.width} × ${imagen.height} px, y esa cara con su sangrado pide `
    + `${px(cara.ancho)} × ${px(cara.alto)}. Se ajusta hasta llenarla y queda a ${Math.floor(ppp)} ppp. `
    + 'Mira en la previsualización que el corte no se lleve nada.');
}

function cubrir(ctx, imagen, rect) {
  // Redondear los bordes compartidos evita huecos de un píxel junto al lomo.
  const x = px(rect.x);
  const y = px(rect.y);
  const ancho = px(rect.x + rect.ancho) - x;
  const alto = px(rect.y + rect.alto) - y;
  const escala = Math.max(ancho / imagen.width, alto / imagen.height);
  const w = ancho / escala;
  const h = alto / escala;
  ctx.drawImage(imagen, (imagen.width - w) / 2, (imagen.height - h) / 2, w, h, x, y, ancho, alto);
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
  ctx.fillText('Código de barras (KDP)', (b.x + b.ancho / 2) * escala,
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

  const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (!jpeg) throw new Error('No se ha podido exportar la portada.');
  const pdf = await crearPdf(datos, 'Portada');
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
  const pulgadas = n => n.toLocaleString('es-ES', { maximumFractionDigits: 3 });
  const mm = n => decimal(pulgadasAMm(n), 2);
  const dimensiones = r => `${pulgadas(r.ancho)}\u00a0×\u00a0${pulgadas(r.alto)}\u00a0in`;
  porId('elegir').textContent = `${buscarPapel(papel).nombre} · ${dimensiones(tamano)} · sin sangrado`;
  porId('total').textContent = paginas;
  porId('margen').textContent = `${pulgadas(cajaSegura(tamano, paginas, 1).x)} in`;
  porId('lomo').textContent = `${pulgadas(m.lomo)} in (${mm(m.lomo)} mm)`;
  porId('cubierta').textContent = `${dimensiones(m)} (${mm(m.ancho)} × ${mm(m.alto)} mm)`;
  porId('textoLomo').textContent = portada?.noCabe ? 'No cabe a 7 pt: el lomo va liso'
    : m.textoLomo ? 'Permitido (80 páginas o más)' : 'No (menos de 80 páginas)';
  porId('ppp').textContent = interior ? `${Math.floor(interior.ppp + 1e-6)} ppp` : 'Sin interior';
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
      enlace.href = '#resultado';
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
  const respuesta = await fetch(`ejemplo/${ruta}`);
  if (!respuesta.ok) throw new Error(`falta ejemplo/${ruta}`);
  return new File([await respuesta.blob()], ruta.split('/').pop(), { type: 'image/png' });
}

async function ponerFicheros(campo, rutas) {
  const lista = new DataTransfer();
  for (const fichero of await Promise.all(rutas.map(ficheroDeEjemplo))) lista.items.add(fichero);
  campos[campo].files = lista.files;
}

porId('ejemplo').addEventListener('click', async ({ currentTarget }) => {
  limpiarResultado();
  estado.textContent = 'Cargando el libro de ejemplo…';
  currentTarget.disabled = true;
  try {
    await Promise.all([
      ponerFicheros('dibujos', Array.from({ length: 12 }, (_, i) => `dibujos/${String(i + 1).padStart(2, '0')}.png`)),
      ponerFicheros('portada', ['portada.png']),
      ponerFicheros('contra', ['contraportada.png']),
    ]);
    campos.blanco.checked = true;
    campos.tamano.value = '8.5x11';
    campos.papel.value = 'blanco';
    campos.fondo.value = '#fcf5e3';
    campos.titulo.value = 'Mandalas sencillos';
    campos.autor.value = 'Ejemplo';
    contarPaginas();
    libro.requestSubmit(libro.querySelector('[value="ambos"]'));
  } catch (error) {
    limpiarResultado();
    mostrarError(`No se ha podido cargar el ejemplo: ${error.message}.`);
  } finally {
    currentTarget.disabled = false;
  }
});

libro.addEventListener('submit', async event => {
  event.preventDefault();
  limpiarResultado();
  try {
    const accion = event.submitter.value;
    const datos = leerLibro(accion);
    if (!datos) return;

    const inicio = performance.now();
    estado.textContent = 'Generando…';
    for (const boton of botones) boton.disabled = true;

    const interior = datos.plan ? await generarInterior(datos) : null;
    const portada = datos.portada ? await generarPortada(datos) : null;
    mostrarMedidas(datos, interior, portada);
    if (interior) publicar('Interior', interior);
    if (portada) publicar('Portada', portada);

    const mensaje = { interior: 'Interior generado', portada: 'Portada generada', ambos: 'Interior y portada generados' };
    estado.textContent = `${mensaje[accion]} en ${decimal((performance.now() - inicio) / 1000, 1)} s.`;
  } catch (error) {
    limpiarResultado();
    mostrarError(`No se ha podido generar el PDF. ${error?.message || 'Error desconocido.'}`);
  } finally {
    for (const boton of botones) boton.disabled = false;
    porId('resultado').scrollIntoView();
  }
});
