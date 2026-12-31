import { T } from './textos.js';

export const SANGRADO = 0.125;
// KDP pide 0,25 in en un interior sin sangrado. Se deja algo más porque la guillotina se mueve hasta 0,125 in.
export const MARGEN_EXTERIOR = 0.375;
export const MARGEN_TAPA = 0.25;
export const MARGEN_LOMO = 0.0625;
export const PAGINAS_TEXTO_LOMO = 80;
export const PPP_MINIMO = 300;

export const PAPELES = [
  { id: 'blanco', grosor: 0.002252 },
  { id: 'crema', grosor: 0.0025 },
  { id: 'color-estandar', grosor: 0.002252 },
  { id: 'color-premium', grosor: 0.002347 },
];

const tablaTamanos = [
  [5, 8],
  [5.06, 7.81],
  [5.25, 8],
  [5.5, 8.5],
  [6, 9],
  [6.14, 9.21],
  [6.69, 9.61],
  [7, 10],
  [7.44, 9.69],
  [7.5, 9.25],
  [8, 10],
  [8.25, 6, 800, 750],
  [8.25, 8.25, 800, 750],
  [8.5, 8.5, 590, 550],
  [8.5, 11, 590, 550],
  [8.27, 11.69, 780, 730, 590, null],
];

export const TAMANOS = tablaTamanos.map(
  ([ancho, alto, maxBlanco = 828, maxCrema = 776, maxPremium = maxBlanco, maxEstandar = 600]) => ({
    id: `${ancho}x${alto}`,
    ancho,
    alto,
    paginas: {
      blanco: [24, maxBlanco],
      crema: [24, maxCrema],
      'color-estandar': maxEstandar === null ? null : [72, maxEstandar],
      'color-premium': [24, maxPremium],
    },
  }),
);

export function buscarTamano(id) {
  const tamano = TAMANOS.find((entrada) => entrada.id === id);
  if (!tamano) throw new Error(T.tamanoDesconocido(id));
  return tamano;
}

export function buscarPapel(id) {
  const papel = PAPELES.find((entrada) => entrada.id === id);
  if (!papel) throw new Error(T.papelDesconocido(id));
  return papel;
}

export function rangoPaginas(tamano, papelId) {
  return Object.hasOwn(tamano.paginas, papelId) ? tamano.paginas[papelId] : null;
}

export function grosorLomo(paginas, papelId) {
  return paginas * buscarPapel(papelId).grosor;
}

export function margenInterior(paginas) {
  if (!(paginas >= 24 && paginas <= 828)) {
    throw new Error(T.margenFuera(paginas));
  }
  if (paginas <= 150) return MARGEN_EXTERIOR;
  if (paginas <= 300) return 0.5;
  if (paginas <= 500) return 0.625;
  if (paginas <= 700) return 0.75;
  return 0.875;
}

// La página del interior mide lo mismo que el libro cortado: ningún dibujo llega al borde, así que va sin sangrado.
export function cajaSegura(tamano, totalPaginas, numeroPagina) {
  const interior = margenInterior(totalPaginas);
  return {
    x: numeroPagina % 2 === 0 ? MARGEN_EXTERIOR : interior,
    y: MARGEN_EXTERIOR,
    ancho: tamano.ancho - interior - MARGEN_EXTERIOR,
    alto: tamano.alto - 2 * MARGEN_EXTERIOR,
  };
}

export function colocarImagen(caja, pxAncho, pxAlto, ppp = PPP_MINIMO) {
  const escalaContain = Math.min(caja.ancho / pxAncho, caja.alto / pxAlto);
  const escala = Math.min(escalaContain, 1 / ppp);
  const ancho = pxAncho * escala;
  const alto = pxAlto * escala;
  return {
    x: caja.x + (caja.ancho - ancho) / 2,
    y: caja.y + (caja.alto - alto) / 2,
    ancho,
    alto,
    ppp: pxAncho / ancho,
    llena: escala / escalaContain,
  };
}

// Una cara de la tapa llena su hueco con el sangrado. Lo que sobra se recorta a partes iguales por los dos lados.
export function cubrirCara(cara, pxAncho, pxAlto) {
  const escala = Math.max(cara.ancho / pxAncho, cara.alto / pxAlto);
  return {
    ppp: 1 / escala,
    recorteX: (pxAncho * escala - cara.ancho) / 2,
    recorteY: (pxAlto * escala - cara.alto) / 2,
  };
}

// El trozo centrado de una imagen que llena un hueco. Safari no dibuja nada si se sale de la imagen, ni por 1e-13.
export function recortar({ width, height }, ancho, alto) {
  const escala = Math.max(ancho / width, alto / height);
  const w = Math.min(width, ancho / escala);
  const h = Math.min(height, alto / escala);
  return [(width - w) / 2, (height - h) / 2, w, h];
}

// Los pasatiempos van detrás de los dibujos y seguidos: se hacen a lápiz y no traspasan la hoja.
export function planPaginas(numImagenes, conBlanco, objetivo = null, numPasatiempos = 0) {
  if (numImagenes + numPasatiempos < 1) {
    throw new Error(T.nadaElegido);
  }
  if (objetivo !== null && (!Number.isInteger(objetivo) || objetivo % 2 !== 0)) {
    throw new Error(T.objetivoPar(objetivo));
  }
  const paginasDibujos = numImagenes * (conBlanco ? 2 : 1);
  const paginasOcupadas = paginasDibujos + numPasatiempos;
  const paginasNecesarias = paginasOcupadas + paginasOcupadas % 2;
  const totalPaginas = objetivo ?? paginasNecesarias;
  if (totalPaginas < paginasNecesarias) {
    throw new Error(T.objetivoCorto(objetivo, paginasNecesarias));
  }
  const blancosFinales = totalPaginas - (conBlanco && !numPasatiempos ? paginasDibujos - 1 : paginasOcupadas);
  if (blancosFinales > 10) {
    throw new Error(T.muchosBlancos(blancosFinales));
  }
  return Array.from({ length: totalPaginas }, (_, posicion) => {
    if (posicion >= paginasDibujos && posicion < paginasOcupadas) {
      return { tipo: 'pasatiempo', indice: posicion - paginasDibujos };
    }
    if (posicion >= paginasDibujos || (conBlanco && posicion % 2 !== 0)) {
      return { tipo: 'blanco' };
    }
    return { tipo: 'dibujo', indice: conBlanco ? posicion / 2 : posicion };
  });
}

export function validarPaginas(tamano, papelId, paginas) {
  const rango = rangoPaginas(tamano, papelId);
  if (rango === null) {
    return [T.papelNoDisponible(T.papeles[papelId], T.tamano(tamano.ancho, tamano.alto))];
  }
  const [minimo, maximo] = rango;
  if (!(paginas >= minimo && paginas <= maximo)) {
    return [T.paginasFuera(paginas, minimo, maximo)];
  }
  return [];
}

export function medidasPortada(tamano, papelId, paginas) {
  const lomo = grosorLomo(paginas, papelId);
  const ancho = SANGRADO + tamano.ancho + lomo + tamano.ancho + SANGRADO;
  const alto = SANGRADO + tamano.alto + SANGRADO;
  const inicioLomo = SANGRADO + tamano.ancho;
  return {
    lomo,
    ancho,
    alto,
    contra: { x: 0, y: 0, ancho: inicioLomo, alto },
    lomoRect: { x: inicioLomo, y: 0, ancho: lomo, alto },
    portada: { x: inicioLomo + lomo, y: 0, ancho: tamano.ancho + SANGRADO, alto },
    textoLomo: paginas >= PAGINAS_TEXTO_LOMO,
    zonaTextoLomo: {
      x: inicioLomo + MARGEN_LOMO,
      y: SANGRADO + MARGEN_EXTERIOR,
      ancho: lomo - 2 * MARGEN_LOMO,
      alto: tamano.alto - 2 * MARGEN_EXTERIOR,
    },
    codigoBarras: {
      x: inicioLomo - 0.25 - 2,
      y: SANGRADO + tamano.alto - 0.25 - 1.2,
      ancho: 2,
      alto: 1.2,
    },
  };
}

export const pulgadasAPuntos = (x) => x * 72;
export const pulgadasAMm = (x) => x * 25.4;
