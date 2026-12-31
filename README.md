# Pasatiempos y libros para imprimir

[English](README.en.md)

Página web gratuita que hace dos cosas: una hoja con una sopa de letras o un sudoku fácil para imprimir en casa, y los dos PDF que pide Amazon KDP para publicar un libro en papel, de colorear o de pasatiempos. Todo ocurre en tu navegador y lo que pones no sale de tu ordenador.

**<https://elraxy.github.io/maquetador-kdp/es/>**

![La hoja para casa: a la izquierda se elige el pasatiempo y a la derecha se ve la hoja](docs/pantalla-es.png)

## La hoja para casa

- Sopa de letras o sudoku fácil, en letra grande y con la solución en otra hoja. En A4 o en carta.
- Las sopas van por temas o con tus palabras, hasta doce. La página dice qué pasa con cada una: si es larga, si está repetida, si lleva un espacio, «ü» o «ç».
- Se imprime directamente o se guarda en PDF. «Otra distinta» la cambia por otra.

## El libro para KDP

![Demo: se elige el libro de ejemplo, salen los dos PDF y se ve la portada con sus guías](docs/demo.webp)

- **Interior.** Pone cada dibujo en una página impar, con la de detrás en blanco si quieres. Respeta los márgenes de KDP, que crecen con el número de páginas, y pone sobre blanco los dibujos transparentes.
- **Pasatiempos.** Añade sopas de letras y sudokus fáciles detrás de los dibujos, o hace un cuaderno solo con ellos. Toda la letra va a 18 puntos o más, soluciones incluidas; si en el tamaño elegido no cabe, lo dice.
- **Portada.** Une contraportada, lomo y portada en una sola hoja, con el sangrado incluido. El texto del lomo solo sale si el libro llega a 80 páginas y cabe a 7 puntos o más.
- **Lomo.** Lo calcula con el número de páginas y el papel. Tiene los 16 tamaños de tapa blanda y los 4 papeles de la ayuda de KDP.
- **Avisos.** Te dice qué dibujos tienen pocos píxeles, si a la portada le falta sangrado y qué opciones elegir en KDP al subir los ficheros.

Hay dos libros de ejemplo, uno de colorear y otro de pasatiempos, para probarlo sin subir nada. Los dibujos van por orden de nombre, y el 2 va antes que el 10.

## En tu ordenador

Hace falta Python 3 o cualquier otro servidor web local. Con doble clic en `index.html` no funciona, porque el navegador no carga así los módulos de JavaScript.

1. En la carpeta del proyecto: `python3 -m http.server 8000`
2. En el navegador: <http://localhost:8000>

La página está en castellano (`/es/`) y en inglés (`/en/`). La dirección sin idioma lleva al del navegador o al último que hayas pulsado.

## Qué no hace

- No escribe páginas de texto, salvo las de los pasatiempos. La portadilla, los créditos o los títulos tienen que ir como imagen.
- No imprime dibujos hasta el borde. El interior del libro va siempre sin sangrado.
- Los pasatiempos no caben en cuatro tamaños de libro (5 × 8, 5,06 × 7,81, 5,25 × 8 y 8,25 × 6 in).
- En una sopa no caben más de seis o siete palabras de 13 o 14 letras, y ninguna de más de 14.
- El lomo es de un color liso.
- Solo hace tapa blanda.
- Los PDF van en RGB y no son PDF/X. KDP prefiere ese formato y, para la portada, CMYK. Los colores pueden variar al imprimir.
- Los pasatiempos van como imagen a 300 ppp, no como texto.
- No gira las fotos de móvil que llevan la rotación aparte (EXIF).
- No sustituye al previsualizador de KDP. Míralo siempre antes de publicar.

## Qué está comprobado

- **Sudokus.** Mil series seguidas, con un resolutor aparte: todos tienen una sola solución y salen sin adivinar, mirando dónde cabe cada número en su fila, su columna o su cuadro.
- **Sopas.** Cada palabra se lee una sola vez, y por casualidad no sale ninguna de la lista de `vetadas.js`.
- **Impresión.** En Chrome para Mac y en el motor de Safari salen dos hojas, a su tamaño, en A4 y en carta. En papel no se ha probado.
- **Norma de KDP.** Los dos libros de ejemplo, con sus portadas, cumplen lo que la ayuda pide y se puede medir en un PDF: tamaño, márgenes, número de páginas, 300 ppp, rayas de 0,3 mm o más, sin transparencias, sin metadatos y sin letras por incrustar. El tuyo se comprueba con `node norma-kdp.mjs interior.pdf portada.pdf --tamano 8.5x11 --papel blanco`, que dice también lo que no mira.
- **Libro.** Comparado con uno de 106 páginas que KDP aceptó en diciembre de 2026: con los mismos dibujos salen el mismo tamaño de página, el mismo lomo y el mismo tamaño de portada. Los PDF de esta página no se han subido a KDP.
- **Navegadores.** Chrome para Mac, el motor de Safari y el Safari de un iPhone simulado con iOS 27.2.
- **Sin probar.** Firefox, Windows, Android y un iPhone de verdad.

Las medidas salen de la ayuda de KDP, consultada el 22 de diciembre de 2026: [interior](https://kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6), [ficheros](https://kdp.amazon.com/en_US/help/topic/G202145060), [portada](https://kdp.amazon.com/en_US/help/topic/G201953020) y [código de barras](https://kdp.amazon.com/en_US/help/topic/G5HDYGP4BXLX4RUW).

## Por dentro

HTML, CSS y JavaScript, sin instalación ni compilación. Los PDF los escribe [pdf-lib](https://github.com/Hopding/pdf-lib), que va incluida en `vendor/`.

- `es/index.html` y `en/index.html`: la página en cada idioma. `textos.js` tiene lo que dice el código y `temas.js`, las palabras de las sopas.
- `casa.js`: la hoja para casa. `palabras.js` explica qué pasa con cada palabra.
- `app.js`: el formulario del libro, sus PDF y las previsualizaciones. `medidas.js` tiene las medidas y las reglas de KDP.
- `pasatiempos.js`: crea las sopas y los sudokus. La misma serie da siempre los mismos.
- `hojas.js`: reparte los pasatiempos en páginas y las pinta.
- `norma-kdp.mjs`: comprueba un PDF contra la ayuda de KDP. Hace falta Node.
- `test/`: se pasan con `node --test`. Una de las pruebas mira que las dos páginas tengan las mismas piezas y que no quede ninguna frase en el otro idioma.

Hecho con Claude Code y Codex.

## Licencia

[MIT](LICENSE). Las de pdf-lib y lo que lleva dentro están en [vendor/LICENCIAS.txt](vendor/LICENCIAS.txt). La letra de los títulos es [Big Shoulders](https://github.com/xotypeco/big_shoulders), con licencia OFL, en `letra/`.

Es un proyecto independiente, sin relación con Amazon. KDP y Kindle Direct Publishing son marcas de Amazon.
