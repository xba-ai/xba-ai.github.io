# Browser dependencies
- Mozilla PDF.js 6.5.438, legacy npm distribution from `pdfjs-dist@6.5.438`. Includes the renderer modules, worker, character maps, standard font files, ICC profiles, and image decoders with their licenses.
- PDF-Lib 1.17.1, browser distribution from `pdf-lib@1.17.1`. Used only to create new image-only PDFs.

The page processes PDF bytes locally. These assets are on the same origin and are cached by the PDF tool's service worker.
