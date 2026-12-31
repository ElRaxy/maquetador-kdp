# Puzzles and books to print

[Castellano](README.md)

A free web page that does two things: a sheet with a word search or an easy sudoku to print at home, and the two PDFs Amazon KDP asks for when you publish a paperback, be it a coloring book or a puzzle book. Everything runs in your browser and what you put in never leaves your computer.

**<https://elraxy.github.io/maquetador-kdp/en/>**

![The puzzle for home: pick the puzzle on the left, see the sheet on the right](docs/pantalla-en.png)

## The puzzle for home

- A word search or an easy sudoku, in large print and with the answer on its own page. US Letter or A4.
- Word searches use built-in topics or your own words, up to twelve. The page tells you what happens to each one: too long, repeated, with a space or with an accent.
- Print it straight away or save it as a PDF. “Another one” swaps it for a new one.

## The book for KDP

![Demo: pick the sample book, get both PDFs and check the cover with its guides](docs/demo-en.webp)

- **Interior.** Places each drawing on an odd page, with a blank page behind it if you want one. It follows KDP's margins, which grow with the page count, and puts transparent drawings on white.
- **Puzzles.** Adds word searches and easy sudokus after the drawings, or makes a book with nothing else. All type is 18 points or larger, answers included; if it does not fit the size you picked, the page says so.
- **Cover.** Joins back cover, spine and front cover on a single sheet, bleed included. Spine text is only printed if the book has at least 80 pages and the text fits at 7 points or more.
- **Spine.** Calculated from the page count and the paper. It covers the 16 paperback sizes and 4 paper types in KDP's help pages.
- **Warnings.** It tells you which drawings are short of pixels, whether the cover image lacks bleed, and which options to choose in KDP when you upload the files.

There are two sample books, one of coloring pages and one of puzzles, so you can try it without uploading anything. Drawings are sorted by file name, and 2 comes before 10.

## On your computer

You need Python 3 or any other local web server. Double-clicking `index.html` does not work, because browsers do not load JavaScript modules that way.

1. In the project folder: `python3 -m http.server 8000`
2. In the browser: <http://localhost:8000>

The page comes in English (`/en/`) and Spanish (`/es/`). The address without a language takes you to your browser's, or to the last one you clicked.

## What it does not do

- It does not write text pages, other than the puzzles. Title page, credits or captions have to be images.
- It does not print drawings to the edge. The book interior never has bleed.
- Puzzles do not fit four of the book sizes (5 × 8, 5.06 × 7.81, 5.25 × 8 and 8.25 × 6 in).
- A word search takes no more than six or seven words of 13 or 14 letters, and none longer than 14.
- The spine is a single flat color.
- Paperback only.
- The PDFs are RGB and not PDF/X. KDP prefers that format and, for the cover, CMYK. Colors may shift in print.
- Puzzles are images at 300 DPI, not text.
- It does not rotate phone photos that store their rotation separately (EXIF).
- It does not replace KDP's previewer. Always check it before you publish.

## What has been checked

- **Sudokus.** A thousand series in a row, with a separate solver: each one has a single solution and can be solved without guessing, by looking at where a number fits in its row, column or box.
- **Word searches.** Each word can be read only once, and no word from the list in `vetadas.js` shows up by chance.
- **Printing.** Chrome for Mac and the Safari engine give two sheets at full size, in US Letter and A4. Not tried on paper.
- **KDP rules.** Both sample books, with their covers, meet what the help pages ask for and can be measured in a PDF: size, margins, page count, 300 DPI, lines of 0.3 mm or more, no transparency, no metadata and no fonts left to embed. Check yours with `node norma-kdp.mjs interior.pdf cover.pdf --tamano 8.5x11 --papel blanco` (trim size and paper; it answers in Spanish and also says what it does not check).
- **Book.** Compared with a 106-page book that KDP accepted in December 2026: the same drawings give the same page size, spine and cover size. The PDFs made by this page have not been uploaded to KDP.
- **Browsers.** Chrome for Mac, the Safari engine and Safari on a simulated iPhone with iOS 27.2.
- **Not tested.** Firefox, Windows, Android and a real iPhone.

Measurements come from KDP's help pages, checked on December 22, 2026: [interior](https://kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6), [files](https://kdp.amazon.com/en_US/help/topic/G202145060), [cover](https://kdp.amazon.com/en_US/help/topic/G201953020) and [barcode](https://kdp.amazon.com/en_US/help/topic/G5HDYGP4BXLX4RUW).

## Under the hood

HTML, CSS and JavaScript, with nothing to install or build. The PDFs are written by [pdf-lib](https://github.com/Hopding/pdf-lib), included in `vendor/`. File names and comments are in Spanish.

- `en/index.html` and `es/index.html`: the page in each language. `textos.js` holds what the code says and `temas.js` the word lists.
- `casa.js`: the puzzle for home. `palabras.js` explains what happens to each word.
- `app.js`: the book form, its PDFs and the previews. `medidas.js` has KDP's measurements and rules.
- `pasatiempos.js`: makes the word searches and sudokus. The same series always gives the same ones.
- `hojas.js`: lays the puzzles out on pages and draws them.
- `norma-kdp.mjs`: checks a PDF against KDP's help pages. It needs Node.
- `test/`: run them with `node --test`. One of the tests checks that both pages have the same parts and that no sentence is left in the other language.

Made with Claude Code and Codex.

## License

[MIT](LICENSE). The ones for pdf-lib and what it bundles are in [vendor/LICENCIAS.txt](vendor/LICENCIAS.txt). Headings are set in [Big Shoulders](https://github.com/xotypeco/big_shoulders), under the OFL license, in `letra/`.

An independent project, not connected to Amazon. KDP and Kindle Direct Publishing are Amazon trademarks.
