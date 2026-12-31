// Cada idioma es otra página: lo escrito pasa a ella al pulsar ES o EN, y no se guarda para más tarde.
export function llevarAlOtroIdioma(formulario, nombres) {
  const clave = `maquetador-kdp:${formulario.id}`;
  const campos = formulario.elements;
  try {
    const escrito = JSON.parse(sessionStorage.getItem(clave));
    sessionStorage.removeItem(clave);
    for (const [nombre, valor] of Object.entries(escrito ?? {})) campos[nombre].value = valor;
  } catch {
    // Sin permiso para guardar, la otra página empieza vacía.
  }
  for (const enlace of document.querySelectorAll('.idiomas a')) {
    enlace.addEventListener('click', () => {
      try {
        sessionStorage.setItem(clave, JSON.stringify(Object.fromEntries(nombres.map(n => [n, campos[n].value]))));
      } catch {
        // Lo mismo.
      }
    });
  }
}
