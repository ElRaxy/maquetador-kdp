import { crearSopa, crearSudoku } from './pasatiempos.js';
import { T, idioma } from './textos.js';
import { VETADAS } from './vetadas.js';

export const LETRA_MINIMA = 18;
const aire = 12;
// La tinta no toca el margen exacto que pide KDP: se queda a dos puntos.
const BORDE = 2;

export const crearCuaderno = ({ sopas, sudokus, listas, serie }) => {
  const pasatiempos = [];
  for (let i = 0; i < Math.max(sopas, sudokus); i++) {
    if (i < sopas) {
      const { nombre, palabras } = listas[i % listas.length];
      const datos = crearSopa({ palabras, semilla: `${serie}-sopa-${i}`, vetadas: VETADAS[idioma] });
      pasatiempos.push({ numero: pasatiempos.length + 1, tipo: 'sopa', nombre, datos });
    }
    if (i < sudokus) {
      const datos = crearSudoku({ semilla: `${serie}-sudoku-${i}` });
      pasatiempos.push({ numero: pasatiempos.length + 1, tipo: 'sudoku', nombre: T.sudoku, datos });
    }
  }
  return { pasatiempos };
};

// Una hoja suelta para casa: el pasatiempo y, en otra hoja, su solución. Sin numerar.
export const crearHojaSuelta = ({ tipo, lista, serie }) => {
  const { nombre, palabras } = tipo === 'sopa' ? lista : { nombre: T.sudoku };
  const datos = tipo === 'sopa'
    ? crearSopa({ palabras, semilla: `${serie}-sopa-0`, vetadas: VETADAS[idioma] })
    : crearSudoku({ semilla: `${serie}-sudoku-0` });
  return { suelta: true, pasatiempos: [{ tipo, nombre, datos }] };
};

const rotulo = ({ numero, nombre }) => (numero ? `${numero}. ${nombre}` : nombre);
const rejilla = (pasatiempo, x, y, lado, resuelta) => {
  const casillas = pasatiempo.tipo === 'sopa' ? pasatiempo.datos.lado : 9;
  return { x, y, lado, casillas, puntos: 0.66 * lado / casillas, pasatiempo, resuelta };
};

export const repartirHojas = ({ pasatiempos, suelta }, caja, medir) => {
  const ancho = caja.ancho * 72 - 2 * BORDE;
  const alto = caja.alto * 72 - 2 * BORDE;

  // Reservamos 0,95 del cuerpo por encima de la línea base y 0,25 por debajo.
  const linea = (texto, x, y, puntos, negrita) => ({ texto, x, y: y + 0.95 * puntos, puntos, negrita });
  const debajo = textos => textos.at(-1).y + 0.25 * textos.at(-1).puntos + aire;
  const parrafo = (texto, y, puntos, negrita) => {
    const textos = [];
    let actual = '';
    for (const palabra of texto.split(/\s+/)) {
      const juntas = actual ? `${actual} ${palabra}` : palabra;
      if (medir(juntas, puntos, negrita) <= ancho) {
        actual = juntas;
      } else {
        if (medir(palabra, puntos, negrita) > ancho) throw new Error(T.noCabeLetra);
        textos.push(linea(actual, 0, y, puntos, negrita));
        y += 1.2 * puntos;
        actual = palabra;
      }
    }
    textos.push(linea(actual, 0, y, puntos, negrita));
    return textos;
  };

  const titulo = texto => {
    let puntos = 26;
    while (puntos > LETRA_MINIMA && medir(texto, puntos, true) > ancho) puntos--;
    return parrafo(texto, 0, puntos, true);
  };

  const hojas = pasatiempos.map(pasatiempo => {
    const { tipo, datos } = pasatiempo;
    const textos = titulo(rotulo(pasatiempo));
    textos.push(...parrafo(T.instrucciones[tipo], debajo(textos), LETRA_MINIMA, false));
    const y = debajo(textos);
    const centrada = altoLista => {
      const lado = Math.min(ancho, alto - y - altoLista);
      return rejilla(pasatiempo, (ancho - lado) / 2, y, lado, false);
    };
    if (tipo === 'sudoku') {
      const r = centrada(0);
      if (r.puntos < LETRA_MINIMA) throw new Error(T.noCabeLetra);
      return { tipo, textos, rejillas: [r] };
    }

    const palabras = datos.palabras.map(p => p.texto.toUpperCase());
    // La lista crece solo mientras no le quite sitio a la rejilla.
    for (const puntos of [28, 26, 24, 22, 20, LETRA_MINIMA]) {
      const mayor = Math.max(...palabras.map(p => medir(p, puntos, false)));
      const columnas = Math.min(4, Math.floor((ancho + aire) / (mayor + aire)));
      if (!columnas) continue;
      const filas = Math.ceil(palabras.length / columnas);
      const r = centrada(aire + filas * 1.3 * puntos);
      if (r.puntos < LETRA_MINIMA || (puntos > 20 && r.lado < ancho)) continue;

      let i = 0;
      for (let c = 0; c < columnas; c++) {
        const x = c * (ancho + aire) / columnas;
        const cantidad = Math.ceil((palabras.length - i) / (columnas - c));
        for (let f = 0; f < cantidad; f++) {
          textos.push(linea(palabras[i++], x, y + r.lado + aire + f * 1.3 * puntos, puntos, false));
        }
      }
      return { tipo, textos, rejillas: [r] };
    }
    throw new Error(T.noCabeLetra);
  });

  const soluciones = (grupo, inicio, nombre) => {
    const textos = titulo(nombre);
    const y = debajo(textos);
    for (const cantidad of suelta ? [1] : [4, 2, 1]) {
      const columnas = cantidad === 4 ? 2 : 1;
      const anchoCelda = (ancho + 2 * aire) / columnas - 2 * aire;
      const altoCelda = (alto - y + aire) / (cantidad / columnas) - aire;
      const cabecera = 1.2 * LETRA_MINIMA + aire;
      const lado = Math.min(anchoCelda, altoCelda - cabecera);
      const rejillas = grupo.slice(inicio, inicio + cantidad).map((p, i) => {
        const x = (i % columnas) * (anchoCelda + 2 * aire) + (anchoCelda - lado) / 2;
        const arriba = y + Math.floor(i / columnas) * (altoCelda + aire);
        return rejilla(p, x, arriba + cabecera, lado, true);
      });
      if (rejillas.some(r => r.puntos < LETRA_MINIMA)) continue;
      for (const { pasatiempo, x, y } of rejillas) {
        const completo = rotulo(pasatiempo);
        const texto = medir(completo, LETRA_MINIMA, true) <= anchoCelda ? completo : `${pasatiempo.numero}.`;
        const largo = medir(texto, LETRA_MINIMA, true);
        if (largo > anchoCelda) throw new Error(T.noCabeLetra);
        textos.push(linea(texto, x + (lado - largo) / 2, y - cabecera, LETRA_MINIMA, true));
      }
      return { tipo: 'soluciones', textos, rejillas };
    }
    throw new Error(T.noCabeLetra);
  };

  for (const tipo of ['sopa', 'sudoku']) {
    const grupo = pasatiempos.filter(p => p.tipo === tipo);
    const nombre = suelta ? T.solucion : T.soluciones[tipo];
    for (let i = 0; i < grupo.length;) {
      const hoja = soluciones(grupo, i, nombre);
      hojas.push(hoja);
      i += hoja.rejillas.length;
    }
  }
  for (const { textos, rejillas } of hojas) {
    for (const pieza of [...textos, ...rejillas]) {
      pieza.x += BORDE;
      pieza.y += BORDE;
    }
  }
  return hojas;
};

const fuente = (puntos, negrita) => `${negrita ? 700 : 400} ${puntos}px Arial, Helvetica, "Liberation Sans", sans-serif`;

const lienzo = (ancho, alto) => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  } catch {
    // Algunos navegadores lanzan una excepción en vez de devolver null.
  }
  throw new Error(T.sinLienzo);
};

export const medirEnLienzo = () => {
  const { ctx } = lienzo(1, 1);
  return (texto, puntos, negrita) => {
    ctx.font = fuente(100, negrita);
    return ctx.measureText(texto).width * puntos / 100;
  };
};

const pintarRejilla = (ctx, { x, y, lado, casillas, puntos, pasatiempo, resuelta }) => {
  const { tipo, datos } = pasatiempo;
  const sopa = tipo === 'sopa';
  const paso = lado / casillas;
  const marcadas = new Set();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = sopa ? 1.5 : 2.5;
  const borde = ctx.lineWidth / 2;
  ctx.beginPath();
  ctx.roundRect(x + borde, y + borde, lado - 2 * borde, lado - 2 * borde, sopa ? 5 : 0);
  ctx.stroke();

  if (!sopa) {
    ctx.lineCap = 'butt';
    for (let i = 1; i < casillas; i++) {
      ctx.lineWidth = i % 3 ? 1 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x + i * paso, y);
      ctx.lineTo(x + i * paso, y + lado);
      ctx.moveTo(x, y + i * paso);
      ctx.lineTo(x + lado, y + i * paso);
      ctx.stroke();
    }
  } else if (resuelta) {
    ctx.strokeStyle = '#cfcfcf';
    // Dos diagonales vecinas están a 0,71 casillas: con más grosor se juntan en una mancha.
    ctx.lineWidth = 0.58 * paso;
    ctx.lineCap = 'round';
    for (const { fila, columna, df, dc, casillas: letras } of datos.palabras) {
      const inicioX = x + (columna + 0.5) * paso;
      const inicioY = y + (fila + 0.5) * paso;
      const largo = (letras.length - 1) * paso;
      ctx.beginPath();
      ctx.moveTo(inicioX, inicioY);
      ctx.lineTo(inicioX + dc * largo, inicioY + df * largo);
      ctx.stroke();
      for (let i = 0; i < letras.length; i++) marcadas.add((fila + i * df) * casillas + columna + i * dc);
    }
  }

  ctx.font = fuente(puntos, false);
  const ascenso = ctx.measureText('H').actualBoundingBoxAscent;
  const signos = sopa ? datos.filas.join('') : resuelta ? datos.solucion : datos.pistas;
  for (let i = 0; i < signos.length; i++) {
    if (!signos[i]) continue;
    const negrita = sopa ? marcadas.has(i) : Boolean(datos.pistas[i]);
    ctx.font = fuente(puntos, negrita);
    ctx.fillStyle = sopa && resuelta && !negrita ? '#767676' : '#000';
    ctx.fillText(String(signos[i]), x + (i % casillas + 0.5) * paso,
      y + (Math.floor(i / casillas) + 0.5) * paso + ascenso / 2);
  }
};

export const pintarHoja = async (hoja, caja, ppp = 300) => {
  const { canvas, ctx } = lienzo(Math.floor(caja.ancho * ppp), Math.floor(caja.alto * ppp));
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(ppp / 72, ppp / 72);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#000';
  for (const { texto, x, y, puntos, negrita } of hoja.textos) {
    ctx.font = fuente(puntos, negrita);
    ctx.fillText(texto, x, y);
  }
  ctx.textAlign = 'center';
  for (const r of hoja.rejillas) pintarRejilla(ctx, r);
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')).catch(() => null);
  if (!png) throw new Error(T.sinPng);
  return png;
};
