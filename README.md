# Tulis

A word processor that runs entirely in your browser. *Tulis* is Malay for "write".
Documents are stored on your device and are never uploaded.

## Features

- **Formatting:** headings, fonts, sizes, bold, italic, underline, strikethrough, sub/superscript,
  text colour, highlight, alignment, line and paragraph spacing, indents, format painter
- **Structure:** bulleted, numbered and check lists, quotes, code blocks, tables (merge, split,
  shading), images, links, footnotes, table of contents, page breaks, special characters
- **Pages:** A4, A5, Letter or Legal, orientation, margins, header, footer, page numbers, zoom,
  web layout, print or save as PDF
- **Review:** find and replace (with regular expressions), comments with replies, word count,
  outline, spell check by your browser
- **Files:** autosave, multiple documents, templates, version history, open
  `.docx .md .html .txt .tulis`, download as `.docx .tulis .html .md .txt`
- **App:** works offline, installable, light and dark mode, focus mode, command palette
  (`Ctrl+Shift+P`), keyboard shortcuts (`Ctrl+/`)

## Limitations

- Documents live in this browser only. Clearing site data deletes them, so download the ones you
  want to keep. `.tulis` keeps everything except version history.
- Opening a `.docx` keeps text, headings, lists, tables, images, links and footnotes. It drops fonts,
  colours, alignment, page setup, headers, footers and comments.
- Page breaks fall between blocks. A paragraph or table taller than the space left moves to the
  next page as a whole; one taller than a page runs over the edge on screen.
- Footnotes are listed at the end of the document on screen and in PDF. In `.docx` they are real
  page footnotes.
- Header, footer and page numbers in PDF output need Chrome or Edge 131 or later.
- There is no tracked changes, mail merge or real-time collaboration.

## Develop

```sh
npm install
npm run dev        # development server
npm test           # unit tests
npm run test:e2e   # browser tests (uses your installed Chrome)
npm run build      # static site in dist/
```

## Deploy to GitHub Pages

1. In the repository, open **Settings › Pages** and set **Source** to **GitHub Actions**.
   Pages for a private repository needs a paid GitHub plan; otherwise make the repository public.
2. Open **Actions › Deploy to GitHub Pages › Run workflow**.

The site is served at `https://<user>.github.io/Tulis/`.

## Code layout

| Path | Contents |
| --- | --- |
| `src/core` | Command registry, storage, UI helpers |
| `src/editor` | Editor setup, custom nodes, pagination, search |
| `src/features` | One module per feature; each registers its commands |
| `src/io` | Import and export formats |
| `build` | Service worker generator |

Built on [Tiptap](https://tiptap.dev) / ProseMirror, [Mammoth](https://github.com/mwilliamson/mammoth.js),
[docx](https://docx.js.org) and [Lucide](https://lucide.dev) icons.

## License

[Apache 2.0](LICENSE)
