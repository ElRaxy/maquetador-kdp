import { enCasillas, revisarPalabras } from './pasatiempos.js';
import { T } from './textos.js';

export const separarPalabras = texto => texto.split(/[\r\n,;]/).map(p => p.trim()).filter(Boolean);

const resumir = (entran, sopas, hayPalabras) => {
  if (!hayPalabras) return T.ningunaEscrita;
  if (!entran) return T.ningunaEntra;
  if (entran === 1) return T.unaEntra;
  if (sopas > 1) return T.repartidas(entran, sopas);
  if (entran === 12) return T.doceEntran;
  return T.variasEntran(entran);
};

const contiene = (lista, casillas) => {
  const reves = [...casillas].reverse().join('');
  let mayor;
  for (const p of lista) {
    if (p.motivo === 'larga' || p.casillas === casillas) continue;
    if (mayor && mayor.casillas.length >= p.casillas.length) continue;
    if (p.casillas.includes(casillas) || p.casillas.includes(reves)) mayor = p;
  }
  return mayor.texto;
};

const explicar = ({ texto, casillas, motivo }, lista) => {
  const largo = casillas.length;
  switch (motivo) {
    case 'corta': return T.corta(texto);
    case 'larga': return T.larga(texto, largo);
    case 'repetida': return T.repetida(texto);
    case 'dentro-de-otra': return T.dentro(texto, contiene(lista, casillas));
    case 'sobra': return T.sobra(texto);
  }

  const original = texto.normalize('NFC').toUpperCase().replace(/[ÁÉÍÓÚ]/g, enCasillas);
  if (original !== casillas) {
    if (original.replace(/[ '’-]/g, '') === casillas) return T.todoJunto(texto, casillas);
    if (original.replaceAll('Ü', 'U') === casillas) return T.sinDieresis(texto, casillas);
    if (original.replaceAll('Ç', 'C') === casillas) return T.conC(texto, casillas);
    return T.seBuscaComo(texto, casillas);
  }
  if (largo === 14) return T.justa(texto);
};

export const explicarPalabras = listas => {
  let entran = 0;
  const notas = [];
  for (const palabras of listas) {
    const lista = revisarPalabras(palabras);
    for (const palabra of lista) {
      const entra = !palabra.motivo;
      if (entra) entran++;
      const texto = explicar(palabra, lista);
      if (texto) notas.push({ entra, texto });
    }
  }
  const resumen = resumir(entran, listas.length, entran || notas.length);
  return { entran, resumen, notas };
};

export const pintarNotas = (nodo, { resumen, notas }) => {
  const parrafo = document.createElement('p');
  parrafo.textContent = resumen;
  const hijos = [parrafo];
  if (notas.length) {
    const lista = document.createElement('ul');
    for (const { entra, texto } of notas) {
      const linea = document.createElement('li');
      if (!entra) linea.className = 'fuera';
      linea.textContent = texto;
      lista.append(linea);
    }
    hijos.push(lista);
  }
  const actuales = nodo.childNodes;
  if (actuales.length === hijos.length && hijos.every((hijo, i) => hijo.isEqualNode(actuales[i]))) return;
  nodo.replaceChildren(...hijos);
};
