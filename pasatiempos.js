import { T, idioma } from './textos.js';

export function azar(semilla) {
  let estado = 2166136261;
  const texto = String(semilla);
  for (let i = 0; i < texto.length; i++) {
    estado = Math.imul(estado ^ texto.charCodeAt(i), 16777619);
  }
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let x = Math.imul(estado ^ (estado >>> 15), estado | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const barajar = (lista, siguiente) => {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(siguiente() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
};

// En castellano la Ñ es otra letra. En inglés va como una N, igual que las demás con tilde.
export const enCasillas = (palabra) => palabra.normalize('NFC').toUpperCase()
  .split('Ñ').map((parte) => parte.normalize('NFD').replace(/[^A-Z]/g, '')).join(idioma === 'es' ? 'Ñ' : 'N');

const inversa = (texto) => texto.split('').reverse().join('');

// Dice qué pasa con cada palabra: sus casillas y, si no entra, el motivo.
export const revisarPalabras = (entrada, tope = 12) => {
  const vistas = new Set();
  const lista = [];
  for (const original of entrada) {
    const texto = original.trim();
    if (!texto) continue;
    const casillas = enCasillas(texto);
    let motivo;
    if (casillas.length < 3) motivo = 'corta';
    else if (casillas.length > 14) motivo = 'larga';
    else if (vistas.has(casillas)) motivo = 'repetida';
    else {
      if (vistas.has(inversa(casillas))) motivo = 'dentro-de-otra';
      vistas.add(casillas);
    }
    lista.push({ texto, casillas, motivo });
  }

  // Cada palabra tiene como mucho 14 letras. Enumerar sus partes evita comparar toda la lista por parejas.
  const contenidas = new Set();
  for (const larga of vistas) {
    for (const sentido of [larga, inversa(larga)]) {
      for (let largo = 3; largo < sentido.length; largo++) {
        for (let i = 0; i + largo <= sentido.length; i++) {
          const parte = sentido.slice(i, i + largo);
          if (vistas.has(parte)) contenidas.add(parte);
        }
      }
    }
  }

  let entran = 0;
  return lista.map(({ texto, casillas, motivo }) => {
    if (motivo) return { texto, casillas, motivo };
    if (contenidas.has(casillas)) return { texto, casillas, motivo: 'dentro-de-otra' };
    if (entran === tope) return { texto, casillas, motivo: 'sobra' };
    entran++;
    return { texto, casillas };
  });
};

const ejes = [[0, 1], [1, 0], [1, 1], [1, -1]];
const sentidos = [...ejes, [0, -1], [-1, 0], [-1, -1], [-1, 1]];

function* lecturas(filas, letras) {
  if (!letras) return;
  // Para una capicúa basta recorrer cada eje en un sentido.
  const direcciones = letras.length === 1 ? [ejes[0]] : letras === inversa(letras) ? ejes : sentidos;
  for (let fila = 0; fila < filas.length; fila++) {
    for (let columna = 0; columna < filas[fila].length; columna++) {
      if (filas[fila][columna] !== letras[0]) continue;
      for (const [df, dc] of direcciones) {
        let i = 1;
        while (i < letras.length && filas[fila + i * df]?.[columna + i * dc] === letras[i]) i++;
        if (i === letras.length) yield { fila, columna, df, dc };
      }
    }
  }
}

export const leerEnSopa = (filas, palabra) => [...lecturas(filas, enCasillas(palabra))];

const recorrido = ({ fila, columna, df, dc }, largo) =>
  Array.from({ length: largo }, (_, i) => [fila + i * df, columna + i * dc]);

const repartir = (cantidad, diagonales, siguiente) => {
  const disponibles = barajar(ejes.slice(0, diagonales ? 3 : 2), siguiente);
  const reserva = disponibles.length * 2;
  const direcciones = Array.from({ length: cantidad }, (_, i) =>
    disponibles[i < reserva ? i % disponibles.length : Math.floor(siguiente() * disponibles.length)]);
  return barajar(direcciones, siguiente);
};

const colocar = (palabras, filas, ocupantes, diagonales, siguiente) => {
  const lado = filas.length;
  const direcciones = repartir(palabras.length, diagonales, siguiente);
  const turnos = palabras.map((palabra, i) => {
    const [df, dc] = direcciones[i];
    const largo = palabra.casillas.length;
    const opciones = [];
    for (let fila = 0; fila + df * (largo - 1) < lado; fila++) {
      for (let columna = 0; columna + dc * (largo - 1) < lado; columna++) {
        opciones.push({ fila, columna, df, dc });
      }
    }
    return { palabra, letras: [...palabra.casillas], marca: 1 << i, opciones: barajar(opciones, siguiente) };
  });
  turnos.sort((a, b) => b.palabra.casillas.length - a.palabra.casillas.length);

  // Limitar las ramas evita agotar todas las combinaciones de un reparto imposible.
  let ramas = 120;
  const probar = (indice) => {
    if (indice === turnos.length) return true;
    const { palabra, letras, marca, opciones } = turnos[indice];
    for (const ruta of opciones) {
      if (ramas <= 0) return false;
      const { fila, columna, df, dc } = ruta;
      const choca = letras.some((letra, i) => {
        const actual = filas[fila + i * df][columna + i * dc];
        return actual && actual !== letra;
      });
      if (choca) continue;
      ramas--;
      const posiciones = recorrido(ruta, letras.length);
      posiciones.forEach(([f, c], i) => {
        filas[f][c] = letras[i];
        ocupantes[f][c] |= marca;
      });
      if (probar(indice + 1)) {
        Object.assign(palabra, ruta);
        return true;
      }
      for (const [f, c] of posiciones) {
        ocupantes[f][c] &= ~marca;
        if (!ocupantes[f][c]) filas[f][c] = '';
      }
    }
    return false;
  };
  return probar(0);
};

const conflicto = (filas, ocupantes, vigiladas) => {
  for (const letras of vigiladas) {
    for (const ruta of lecturas(filas, letras)) {
      const posiciones = recorrido(ruta, letras.length);
      // Tras los descartes, solo la ruta propia puede contener una palabra pedida entera.
      const comun = posiciones.reduce((mascara, [f, c]) => mascara & ocupantes[f][c], -1);
      if (!comun) return posiciones.filter(([f, c]) => !ocupantes[f][c]);
    }
  }
  return null;
};

// El relleno lleva las letras en la proporción de cada idioma.
const frecuencia = {
  es: 'AAAAAAAAAAAAABBCCCCCDDDDDEEEEEEEEEEEEEEFGHHIIIIIIJLLLLLMMNNNNNNÑOOOOOOOOOPPQRRRRRRSSSSSSSSTTTTUUUUUVXYZ',
  en: 'AAAAAAAABBCCCDDDDEEEEEEEEEEEEFFGGHHHHHHIIIIIIIJKLLLLMMNNNNNNNOOOOOOOOPPQRRRRRRSSSSSSTTTTTTTTTUUUVWWXYYZ',
};

export function crearSopa({ palabras: entrada, semilla, vetadas = [], diagonales = true }) {
  const siguiente = azar(semilla);
  const revisadas = revisarPalabras(entrada);
  const palabras = revisadas.filter((p) => !p.motivo);
  const descartadas = revisadas.filter((p) => p.motivo).map(({ texto, motivo }) => ({ texto, motivo }));
  if (!palabras.length) throw new Error(T.sinPalabras);
  const vigiladas = new Set(palabras.map((p) => p.casillas));
  for (const texto of vetadas) {
    const veto = enCasillas(texto);
    if (veto && veto.length <= 15) vigiladas.add(veto);
  }
  const letras = [...frecuencia[idioma]].filter((letra) => !vigiladas.has(letra));
  const elegir = (lista) => lista[Math.floor(siguiente() * lista.length)];
  const minimo = Math.max(10, ...palabras.map((p) => p.casillas.length));

  for (let lado = minimo; lado <= 15; lado++) {
    for (let intento = 0; intento < 60; intento++) {
      const filas = Array.from({ length: lado }, () => Array(lado).fill(''));
      const ocupantes = filas.map(() => Array(lado).fill(0));
      if (!colocar(palabras, filas, ocupantes, diagonales, siguiente)) continue;
      if (conflicto(filas, ocupantes, vigiladas)) continue;
      if (!letras.length && filas.some((fila) => fila.includes(''))) continue;
      for (const fila of filas) {
        for (let c = 0; c < lado; c++) if (!fila[c]) fila[c] = elegir(letras);
      }
      for (let cambios = 0; cambios <= 50; cambios++) {
        const libres = conflicto(filas, ocupantes, vigiladas);
        if (!libres) return { lado, filas: filas.map((fila) => fila.join('')), palabras, descartadas };
        if (!libres.length || cambios === 50) break;
        const [f, c] = elegir(libres);
        const alternativas = letras.filter((letra) => letra !== filas[f][c]);
        if (!alternativas.length) break;
        filas[f][c] = elegir(alternativas);
      }
    }
  }
  throw new Error(T.noCabenPalabras);
}

const indices = Array.from({ length: 81 }, (_, i) => i);
const grupos = indices.map((i) => {
  const fila = Math.floor(i / 9);
  const columna = i % 9;
  return [fila, 9 + columna, 18 + Math.floor(fila / 3) * 3 + Math.floor(columna / 3)];
});
const unidades = Array.from({ length: 27 }, (_, grupo) => indices.filter((i) => grupos[i].includes(grupo)));
const todas = 0b1111111110;
const unica = (mascara) => mascara !== 0 && (mascara & (mascara - 1)) === 0;
const cifraDe = (bit) => 31 - Math.clz32(bit);

const preparar = (pistas) => {
  if (pistas.length !== 81) return null;
  const rejilla = Array(81).fill(0);
  const usadas = Array(27).fill(0);
  const candidatas = (i) => {
    const [fila, columna, caja] = grupos[i];
    return todas & ~(usadas[fila] | usadas[columna] | usadas[caja]);
  };
  const poner = (i, cifra) => {
    const cambio = ((1 << rejilla[i]) ^ (1 << cifra)) & todas;
    for (const grupo of grupos[i]) usadas[grupo] ^= cambio;
    rejilla[i] = cifra;
  };
  for (const i of indices) {
    const cifra = pistas[i];
    if (cifra === 0) continue;
    if (!Number.isInteger(cifra) || cifra < 1 || cifra > 9 || !(candidatas(i) & (1 << cifra))) return null;
    poner(i, cifra);
  }
  return { rejilla, candidatas, poner };
};

const cantidades = Array.from({ length: 1024 }, (_, mascara) => {
  let total = 0;
  for (let bits = mascara; bits; bits &= bits - 1) total++;
  return total;
});

const contar = (estado, limite, siguiente) => {
  const { rejilla, candidatas, poner } = estado;
  let hueco = -1;
  let opciones = todas;
  for (const i of indices) {
    if (rejilla[i]) continue;
    const posibles = candidatas(i);
    if (!posibles) return 0;
    if (hueco < 0 || cantidades[posibles] < cantidades[opciones]) {
      hueco = i;
      opciones = posibles;
    }
  }
  if (hueco < 0) return 1;

  const cifras = [];
  for (let bits = opciones; bits; bits &= bits - 1) cifras.push(cifraDe(bits & -bits));
  if (siguiente) barajar(cifras, siguiente);
  let total = 0;
  for (const cifra of cifras) {
    poner(hueco, cifra);
    total += contar(estado, limite - total, siguiente);
    // Al llegar al límite conservamos la solución para generar la rejilla completa.
    if (total >= limite) return total;
    poner(hueco, 0);
  }
  return total;
};

export function resolverSudoku(pistas, limite = 2) {
  const estado = preparar(pistas);
  return estado && limite > 0 ? contar(estado, limite) : 0;
}

// Fácil: se acaba viendo que una cifra solo cabe en un sitio de su fila, columna o cuadro. Y hasta que quedan ocho
// casillas hay siempre tres cifras o más que se pueden poner ya, para no atascarse buscando la única salida.
export function esFacil(pistas) {
  const estado = preparar(pistas);
  if (!estado) return false;
  const { rejilla, candidatas, poner } = estado;
  for (let vacias = rejilla.filter((cifra) => !cifra).length; vacias; vacias--) {
    const salidas = new Map();
    for (const unidad of unidades) {
      const libres = unidad.filter((i) => !rejilla[i]);
      let vistas = 0;
      let repetidas = 0;
      for (const i of libres) {
        repetidas |= vistas & candidatas(i);
        vistas |= candidatas(i);
      }
      for (const i of libres) {
        const sola = candidatas(i) & ~repetidas;
        if (sola) salidas.set(i, cifraDe(sola));
      }
    }
    if (!salidas.size || (vacias > 8 && salidas.size < 3)) return false;
    const i = Math.min(...salidas.keys());
    poner(i, salidas.get(i));
  }
  return true;
}

export function crearSudoku({ semilla }) {
  const siguiente = azar(semilla);
  for (let intento = 0; intento < 20; intento++) {
    const estado = preparar(Array(81).fill(0));
    contar(estado, 1, siguiente);
    const solucion = estado.rejilla;
    const pistas = [...solucion];
    let dadas = 81;
    for (const i of barajar(indices.slice(0, 41), siguiente)) {
      const pareja = 80 - i;
      const cantidad = i === pareja ? 1 : 2;
      if (dadas - cantidad < 36) continue;
      pistas[i] = pistas[pareja] = 0;
      if (esFacil(pistas)) {
        dadas -= cantidad;
      } else {
        pistas[i] = solucion[i];
        pistas[pareja] = solucion[pareja];
      }
    }
    if (dadas <= 40 && resolverSudoku(pistas) === 1) return { pistas, solucion };
  }
  throw new Error(T.sinSudoku);
}
