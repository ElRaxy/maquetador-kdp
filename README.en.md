# Maquetador KDP

[Castellano](README.md)

A web page that turns your drawings into the two PDFs Amazon KDP asks for when you publish a paperback coloring book: the interior and the full cover, with the spine already worked out. Everything runs in your browser and your images never leave your computer. The interface is in Spanish.

![Result with the sample book: measurements, links to both PDFs and the cover with its guides](docs/resultado.png)

## What it does

- **Interior.** Places each drawing on an odd page, with a blank page behind it if you want one. It follows KDP's margins, which grow with the page count.
- **Cover.** Joins back cover, spine and front cover on a single sheet, bleed included. Spine text is only printed if the book has at least 80 pages and the text fits at 7 points or more.
- **Spine.** Calculated from the page count and the paper. It covers the 16 paperback sizes and 4 paper types in KDP's help pages.
- **Warnings.** It tells you which drawings are short of pixels, whether the cover image lacks bleed, and which options to choose in KDP when you upload the files.

## How to open it

**On the web:** <https://elraxy.github.io/maquetador-kdp/>. The «Probar con un libro de ejemplo» button makes a sample book without uploading anything.

**On your computer** you need Python 3 or any other local web server. Double-clicking `index.html` does not work, because browsers do not load JavaScript modules that way.

1. In the project folder: `python3 -m http.server 8000`
2. In the browser: <http://localhost:8000>

Drawings are sorted by file name, and 2 comes before 10.

![Form filled in with the sample book](docs/formulario.png)

## What it does not do

- It does not write text pages. Title page, credits or captions have to be images.
- It does not print drawings to the edge. The interior never has bleed.
- The spine is a single flat color.
- Paperback only.
- The PDFs are RGB. KDP recommends CMYK for the cover, and colors may shift in print.
- It does not rotate phone photos that store their rotation separately (EXIF).
- It does not replace KDP's previewer. Always check it before you publish.

## What has been checked

Compared with a 106-page book that KDP accepted in December 2026: with the same drawings, the page size, the spine and the cover size all match. The PDFs made by this page have not been uploaded to KDP. It has been tested in Chrome on a Mac, in Safari's engine and in Safari on a simulated iPhone with iOS 27.2. It has not been tested in Firefox, Windows, Android or on a real iPhone. If the browser cannot handle a cover that large, the page says so.

The measurements come from KDP's help pages, read on 22 December 2026: [interior](https://kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6), [cover](https://kdp.amazon.com/en_US/help/topic/G201953020) and [barcode](https://kdp.amazon.com/en_US/help/topic/G5HDYGP4BXLX4RUW).

## Inside

HTML, CSS and JavaScript, with nothing to install or build. The PDFs are written by [pdf-lib](https://github.com/Hopding/pdf-lib), included in `vendor/`.

- `medidas.js`: KDP's measurements and rules.
- `app.js`: the form, the PDFs and the previews.
- `test/`: tests for the measurements. Run them with `node --test`.

Built with Claude Code and Codex.

## License

[MIT](LICENSE). The licenses for pdf-lib and the code bundled in it are in [vendor/LICENCIAS.txt](vendor/LICENCIAS.txt).

This is an independent project, not affiliated with Amazon. KDP and Kindle Direct Publishing are trademarks of Amazon.
