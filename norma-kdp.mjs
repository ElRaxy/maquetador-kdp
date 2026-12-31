import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream, decodePDFRawStream } from './vendor/pdf-lib.esm.min.js';
import { TAMANOS, rangoPaginas } from './medidas.js';

const normas = [
  ['Sin contraseña', 'Do not lock or encrypt the files.'],
  ['Sin metadatos ni notas', 'should not contain crop marks, trim marks, bookmarks, comments, invisible objects, annotations, placeholder text, or metadata'],
  ['Letras incrustadas', 'Embed all fonts in your native file prior to submission.'],
  ['Resolución', 'at least 300 DPI'],
  ['Sin transparencias', 'Flatten transparent objects and layers'],
  ['Peso', 'The maximum file size for conversion is 650MB'],
  ['Tamaño de página', 'Specified page size matches the intended trim size'],
  ['Número de páginas', 'The minimum page and maximum page count depends on the book format, ink, paper, and trim size options you’ve chosen.'],
  ['Margen del lomo', 'The inside margin size depends on the page count'],
  ['Margen de fuera, arriba y abajo', 'at least 0.25 in'],
  ['Páginas en blanco', 'no more than 4 consecutive blank pages at the beginning or middle of your manuscript file and/or 10 consecutive blank pages at the end'],
  ['Una sola página', 'Your cover must be a single PDF file'],
  ['Tamaño de la portada', 'Cover Width = Bleed + Back Cover Width + Spine Width + Front Cover Width + Bleed'],
  ['La imagen llega al borde', 'extends 0.125" (3.2 mm) past the trim line'],
];

const grosor = { blanco: 0.002252, crema: 0.0025, 'color-premium': 0.002347, 'color-estandar': 0.002252 };
const sangrado = 0.125;
const margenLomo = n => {
  if (n <= 150) return 0.375;
  if (n <= 300) return 0.5;
  if (n <= 500) return 0.625;
  if (n <= 700) return 0.75;
  return 0.875;
};

const nombre = PDFName.of;
const leer = (dic, clave) => dic?.lookup(nombre(clave));
const tipo = dic => leer(dic, 'Type')?.toString();
const numero = (dic, clave) => leer(dic, clave)?.asNumber();
// bien: true, false o null, que es «sin medir» y nunca cuenta como bueno.
const regla = (regla, bien, medido) => ({ regla, bien, medido, nombre: normas[regla - 1][0], norma: normas[regla - 1][1] });
const corto = n => +n.toFixed(4);
// Las cuentas con decimales no salen exactas: un margen de 0,3749 puede dar 0,37489999.
const redondeo = 1e-9;

const metadatos = ({ context, catalog }, paginas) => {
  const presentes = [];
  if (context.lookup(context.trailerInfo.Info)?.keys().length) presentes.push('Info');
  for (const clave of ['Metadata', 'Outlines', 'AcroForm', 'OCProperties', 'Names', 'OpenAction', 'AA']) {
    if (catalog.has(nombre(clave))) presentes.push(clave);
  }
  paginas.forEach(({ node }, i) => {
    if (leer(node, 'Annots')?.size()) presentes.push(`Annots en la página ${i + 1}`);
  });
  return regla(2, !presentes.length, presentes.join(', ') || 'ninguno');
};

// Las referencias ya se recorren al enumerar los objetos. Los estados gráficos pueden ir dentro de la página.
const diccionarios = objeto => {
  if (objeto instanceof PDFStream) return diccionarios(objeto.dict);
  if (objeto instanceof PDFArray) return objeto.asArray().flatMap(diccionarios);
  if (objeto instanceof PDFDict) return [objeto, ...objeto.values().flatMap(diccionarios)];
  return [];
};

const sinIncrustar = fuente => {
  const subtipo = leer(fuente, 'Subtype')?.toString();
  if (subtipo === '/Type3') return false;
  if (subtipo === '/Type0') fuente = leer(fuente, 'DescendantFonts')?.lookup(0);
  const descriptor = leer(fuente, 'FontDescriptor');
  return !['FontFile', 'FontFile2', 'FontFile3'].some(clave => leer(descriptor, clave));
};

const transparente = objeto => {
  if (leer(objeto, 'Subtype')?.toString() === '/Image') {
    return objeto.has(nombre('SMask')) || objeto.has(nombre('Mask'));
  }
  return numero(objeto, 'ca') < 1 || numero(objeto, 'CA') < 1;
};

const multiplicar = ([a, b, c, d, e, f], [A, B, C, D, E, F]) => [
  a * A + b * C, a * B + b * D,
  c * A + d * C, c * B + d * D,
  e * A + f * C + E, e * B + f * D + F,
];

const dibujo = (imagen, [a, b, c, d, e, f], { x, y, width, height }) => {
  // Girada, su caja no dice qué cubre; sin área, no se ve.
  if (Math.abs(b) + Math.abs(c) > redondeo || !(Math.abs(a * d) > redondeo)) return null;
  const xs = [e, e + a, e + c, e + a + c];
  const ys = [f, f + b, f + d, f + b + d];
  return {
    ppp: Math.min(72 * numero(imagen, 'Width') / Math.hypot(a, b),
      72 * numero(imagen, 'Height') / Math.hypot(c, d)),
    izquierda: (Math.min(...xs) - x) / 72,
    derecha: (x + width - Math.max(...xs)) / 72,
    abajo: (Math.min(...ys) - y) / 72,
    arriba: (y + height - Math.max(...ys)) / 72,
  };
};

const dibujos = (pagina, indice) => {
  const desconocido = op => `no sé leer el operador ${op} de la página ${indice + 1}`;
  const contenido = pagina.node.Contents();
  if (!contenido) return [];
  const trozos = contenido instanceof PDFArray ? contenido.asArray() : [contenido];
  let texto;
  try {
    texto = trozos.map(trozo => {
      const flujo = pagina.doc.context.lookup(trozo);
      return Buffer.from(decodePDFRawStream(flujo).decode()).toString('latin1');
    }).join('\n');
  } catch {
    return `no se pudo descodificar el contenido de la página ${indice + 1}`;
  }
  const objetos = leer(pagina.node.Resources(), 'XObject');
  const pila = [];
  const imagenes = [];
  const operandos = [];
  let matriz = [1, 0, 0, 1, 0, 0];
  const tokens = texto.replace(/%[^\r\n]*/g, '').match(/\/[^\s/]+|[^\s/]+/g) ?? [];
  for (const op of tokens) {
    if (!/^[a-z'"][\w*]*$/i.test(op)) {
      operandos.push(op);
      continue;
    }
    if (op === 'q') pila.push(matriz);
    else if (op === 'Q' && pila.length) matriz = pila.pop();
    else if (op === 'cm' && operandos.length === 6) matriz = multiplicar(operandos.map(Number), matriz);
    else if (op === 'Do') {
      const flujo = leer(objetos, operandos[0]?.slice(1));
      if (!(flujo instanceof PDFStream) || leer(flujo.dict, 'Subtype')?.toString() !== '/Image') return desconocido(op);
      const imagen = dibujo(flujo.dict, matriz, pagina.getMediaBox());
      if (!imagen) return `hay una imagen girada o sin área en la página ${indice + 1}`;
      imagenes.push(imagen);
    } else if (op !== 'gs') return desconocido(op);
    operandos.length = 0;
  }
  return imagenes;
};

const sinGiro = pagina => pagina.getRotation().angle === 0;
const medidas = (paginas, ancho, alto, portada) => {
  const cajas = ['MediaBox', 'CropBox', 'BleedBox', 'TrimBox'];
  const fallos = [];
  paginas.forEach((pagina, i) => {
    if (!portada && !sinGiro(pagina)) fallos.push(`la página ${i + 1} está girada`);
    for (const caja of cajas) {
      const { width, height } = pagina[`get${caja}`]();
      const w = width / 72;
      const h = height / 72;
      if (!(Math.abs(w - ancho) <= 0.001 + redondeo && Math.abs(h - alto) <= 0.001 + redondeo)) {
        fallos.push(`la página ${i + 1} mide ${corto(w)} × ${corto(h)} in (${caja}) y pide ${corto(ancho)} × ${corto(alto)}`);
      }
    }
  });
  const { width, height } = paginas[0].getMediaBox();
  return regla(portada ? 13 : 7, !fallos.length, fallos.length ? `${fallos[0]}${fallos.length > 1 ? ` y ${fallos.length - 1} casos más` : ''}` : `${corto(width / 72)} × ${corto(height / 72)} in`);
};

const blancos = hojas => {
  let seguidas = 0;
  let maximo = 0;
  for (const hoja of hojas) {
    if (!hoja.length) seguidas++;
    else {
      maximo = Math.max(maximo, seguidas);
      seguidas = 0;
    }
  }
  return regla(11, maximo <= 4 && seguidas <= 10, `${maximo} seguidas, ${seguidas} al final`);
};

const comprobar = async (bytes, { tamano, papel, paginas: total }) => {
  let pdf;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  } catch (error) {
    if (error.message.startsWith('Input document to `PDFDocument.load` is encrypted.')) {
      return { reglas: [regla(1, false, 'cifrado')] };
    }
    throw new Error('PDF ilegible');
  }
  const paginas = pdf.getPages();
  const n = paginas.length;
  const objetos = pdf.context.enumerateIndirectObjects().flatMap(([, objeto]) => diccionarios(objeto));
  const fuentes = objetos.filter(objeto => tipo(objeto) === '/Font' && sinIncrustar(objeto));
  const transparencias = objetos.filter(transparente);
  const hojas = paginas.map(dibujos);
  const error = hojas.find(hoja => typeof hoja === 'string');
  const imagenes = error ? [] : hojas.flat();
  const minimo = medir => imagenes.reduce((valor, imagen) => Math.min(valor, medir(imagen)), Infinity);
  const comprobarDibujo = (id, bien, medido) => error ? regla(id, null, error) : regla(id, bien, medido);
  const ppp = minimo(imagen => imagen.ppp);
  const reglas = [
    regla(1, true, 'sin cifrar'),
    metadatos(pdf, paginas),
    regla(3, !fuentes.length, `${fuentes.length} fuentes sin incrustar`),
    comprobarDibujo(4, ppp >= 300 - 0.001, imagenes.length ? `${corto(ppp)} ppp` : 'sin imágenes'),
    regla(5, !transparencias.length, `${transparencias.length} objetos transparentes`),
    regla(6, bytes.byteLength < 650000000, `${corto(bytes.byteLength / 1e6)} MB`),
  ];
  const { ancho, alto } = tamano;
  if (total !== undefined) {
    const falta = Math.min(...imagenes.map(({ izquierda, derecha, arriba, abajo }) => Math.max(izquierda, derecha, arriba, abajo)));
    reglas.push(
      regla(12, n === 1 && sinGiro(paginas[0]), `${n} ${n === 1 ? 'página' : 'páginas'}, ${paginas.every(sinGiro) ? 'sin giro' : 'con giro'}`),
      medidas(paginas, 2 * (ancho + sangrado) + total * grosor[papel], alto + 2 * sangrado, true),
      comprobarDibujo(14, falta <= 0.001 + redondeo,
        !imagenes.length ? 'sin imágenes' : falta > 0.001 ? `le faltan ${corto(falta)} in` : 'los cuatro'),
    );
  } else {
    const rango = rangoPaginas(tamano, papel);
    let interior = Infinity;
    let exterior = Infinity;
    if (!error) hojas.forEach((hoja, i) => {
      for (const { izquierda, derecha, arriba, abajo } of hoja) {
        interior = Math.min(interior, i % 2 ? derecha : izquierda);
        exterior = Math.min(exterior, i % 2 ? izquierda : derecha, arriba, abajo);
      }
    });
    reglas.push(
      medidas(paginas, ancho, alto, false),
      regla(8, !!rango && n % 2 === 0 && n >= rango[0] && n <= rango[1], `${n} páginas`),
      comprobarDibujo(9, interior >= margenLomo(n) - 0.0001 - redondeo, imagenes.length ? `${corto(interior)} in` : 'sin imágenes'),
      comprobarDibujo(10, exterior >= 0.25 - 0.0001 - redondeo, imagenes.length ? `${corto(exterior)} in` : 'sin imágenes'),
      error ? regla(11, null, error) : blancos(hojas),
    );
  }
  return { reglas, paginas: n };
};

export const revisarInterior = async (bytes, { tamano, papel }) => (await comprobar(bytes, { tamano, papel })).reglas;
export const revisarPortada = async (bytes, opciones) => (await comprobar(bytes, opciones)).reglas;

const principal = async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      tamano: { type: 'string', default: '8.5x11' },
      papel: { type: 'string', default: 'blanco' },
    },
  });
  const [interior, portada] = positionals;
  if (!interior || positionals.length > 2) throw new Error('Uso: node norma-kdp.mjs <interior.pdf> [portada.pdf] [--tamano 8.5x11] [--papel blanco]');
  const tamano = TAMANOS.find(t => t.id === values.tamano);
  if (!tamano) throw new Error('Tamaño desconocido');
  const { papel } = values;
  if (!Object.hasOwn(grosor, papel)) throw new Error('Papel desconocido');
  const { reglas, paginas } = await comprobar(await readFile(interior), { tamano, papel });
  const revisados = [[interior, reglas]];
  if (portada && paginas === undefined) console.log('No se revisa la portada porque el interior está cifrado.');
  else if (portada) revisados.push([portada, await revisarPortada(await readFile(portada), { tamano, papel, paginas })]);
  for (const [fichero, suyas] of revisados) {
    console.log(fichero);
    for (const { nombre, bien, medido, norma } of suyas) console.log(`  ${bien === null ? 'sin medir' : bien ? 'bien     ' : 'MAL      '}  ${nombre}: ${medido}. «${norma}»`);
  }
  const todas = revisados.flatMap(([, suyas]) => suyas);
  const fallos = todas.filter(r => r.bien === false).length;
  const sinMedir = todas.filter(r => r.bien === null).length;
  if (fallos) console.log(fallos === 1 ? 'Falla 1 regla' : `Fallan ${fallos} reglas`);
  if (sinMedir) console.log(`${sinMedir === 1 ? 'Queda 1 regla' : `Quedan ${sinMedir} reglas`} sin medir: este programa solo sabe leer páginas hechas con imágenes. Mira esas reglas en el previsualizador de KDP.`);
  if (!fallos && !sinMedir) console.log('Todo bien');
  console.log('No se comprueba si el código de barras tapa un dibujo, el tamaño de la letra, el grosor de las rayas ni el CMYK recomendado para la portada.');
  return fallos ? 1 : sinMedir ? 2 : 0;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await principal();
  } catch (error) {
    console.error(error.code ? 'No se pudo leer el fichero o interpretar los argumentos' : error.message);
    process.exitCode = 2;
  }
}
