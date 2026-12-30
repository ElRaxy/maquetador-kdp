# Maquetador KDP

[English](README.en.md)

Página web que convierte tus dibujos en los dos PDF que pide Amazon KDP para publicar un libro de colorear en papel: el interior y la portada completa, con el lomo ya calculado. Todo ocurre en tu navegador y las imágenes no salen de tu ordenador.

![Resultado con el libro de ejemplo: medidas, enlaces a los dos PDF y portada con sus guías](docs/resultado.png)

## Qué hace

- **Interior.** Pone cada dibujo en una página impar, con la de detrás en blanco si quieres. Respeta los márgenes de KDP, que crecen con el número de páginas.
- **Portada.** Une contraportada, lomo y portada en una sola hoja, con el sangrado incluido. El texto del lomo solo sale si el libro llega a 80 páginas y cabe a 7 puntos o más.
- **Lomo.** Lo calcula con el número de páginas y el papel. Tiene los 16 tamaños de tapa blanda y los 4 papeles de la ayuda de KDP.
- **Avisos.** Te dice qué dibujos tienen pocos píxeles, si a la portada le falta sangrado y qué opciones elegir en KDP al subir los ficheros.

## Cómo se abre

**En la web:** <https://elraxy.github.io/maquetador-kdp/>. El botón «Probar con un libro de ejemplo» hace uno sin que subas nada.

**En tu ordenador** hace falta Python 3 o cualquier otro servidor web local. Con doble clic en `index.html` no funciona, porque el navegador no carga así los módulos de JavaScript.

1. En la carpeta del proyecto: `python3 -m http.server 8000`
2. En el navegador: <http://localhost:8000>

Los dibujos van por orden de nombre, y el 2 va antes que el 10.

![Formulario con el libro de ejemplo](docs/formulario.png)

## Qué no hace

- No escribe páginas de texto. La portadilla, los créditos o los títulos tienen que ir como imagen.
- No imprime dibujos hasta el borde. El interior va siempre sin sangrado.
- El lomo es de un color liso.
- Solo hace tapa blanda.
- Los PDF van en RGB. KDP recomienda CMYK para la portada, y los colores pueden variar al imprimir.
- No gira las fotos de móvil que llevan la rotación aparte (EXIF).
- No sustituye al previsualizador de KDP. Míralo siempre antes de publicar.

## Qué está comprobado

Comparado con un libro de 106 páginas que KDP aceptó en diciembre de 2026: con los mismos dibujos salen el mismo tamaño de página, el mismo lomo y el mismo tamaño de portada. Los PDF de esta página no se han subido a KDP. Está probado en Chrome para Mac, en el motor de Safari y en el Safari de un iPhone simulado con iOS 27.2. En Firefox, Windows, Android y un iPhone de verdad, no. Si el navegador no puede con una portada tan grande, la página lo dice.

Las medidas salen de la ayuda de KDP, consultada el 22 de diciembre de 2026: [interior](https://kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6), [portada](https://kdp.amazon.com/en_US/help/topic/G201953020) y [código de barras](https://kdp.amazon.com/en_US/help/topic/G5HDYGP4BXLX4RUW).

## Por dentro

HTML, CSS y JavaScript, sin instalación ni compilación. Los PDF los escribe [pdf-lib](https://github.com/Hopding/pdf-lib), que va incluida en `vendor/`.

- `medidas.js`: las medidas y las reglas de KDP.
- `app.js`: el formulario, los PDF y las previsualizaciones.
- `test/`: pruebas de las medidas. Se pasan con `node --test`.

Hecho con Claude Code y Codex.

## Licencia

[MIT](LICENSE). Las de pdf-lib y lo que lleva dentro están en [vendor/LICENCIAS.txt](vendor/LICENCIAS.txt).

Es un proyecto independiente, sin relación con Amazon. KDP y Kindle Direct Publishing son marcas de Amazon.
