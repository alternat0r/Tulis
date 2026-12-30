# Tulis

A word processor that runs entirely in your browser. *Tulis* is Malay for "write".
Documents are stored on your device and are never uploaded.

**Use it now: <https://alternat0r.github.io/Tulis/>**

![The Tulis editor](docs/images/editor.png)

| Documents screen | Image tools |
| --- | --- |
| ![Templates and recent documents](docs/images/home.jpg) | ![Right-click menu on an image](docs/images/image-menu.png) |
| **Find and replace** | **Comments** |
| ![Find and replace](docs/images/find.png) | ![The comments panel](docs/images/comments.png) |

See the **[user guide](docs/guide.md)** for how to use everything. It is also in the app under
**Help ▸ Documentation**.

## Features

- **Formatting:** headings, fonts, sizes, bold, italic, underline, strikethrough, sub/superscript,
  text colour, highlight, alignment, line and paragraph spacing, indents, format painter
- **Structure:** bulleted, numbered and check lists, quotes, code blocks, tables (preset styles,
  merge, split, shading), images with cropping, links, footnotes, table of contents, page breaks, special characters
- **Pages:** A4, A5, Letter or Legal, orientation, margins, header, footer, page numbers, zoom,
  fit to width, web layout, print or save as PDF
- **Review:** find and replace (with regular expressions), comments with replies, word count,
  outline, spell check by your browser
- **Files:** autosave, multiple documents in tabs (right-click a tab for ways to close), page thumbnails, a list of the 20 most recent, templates, numbered versions, open
  `.docx .md .html .txt .tulis` (also by drag and drop), download as `.docx .tulis .html .md .txt`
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
SCREENSHOTS=1 npx playwright test screenshots   # retake docs/images
npm run build      # static site in dist/
```

## Deploy to GitHub Pages

Open **Actions › Deploy to GitHub Pages › Run workflow** to publish the latest `main`. Pushing alone
does not update the site.

In a fork, first set **Settings › Pages › Source** to **GitHub Actions**.

## Code layout

| Path | Contents |
| --- | --- |
| `src/core` | Command registry, storage, UI helpers |
| `src/editor` | Editor setup, custom nodes, pagination, search |
| `src/features` | One module per feature; each registers its commands |
| `src/io` | Import and export formats |
| `build` | Service worker and artwork generators |
| `docs` | User guide and screenshots |

Built on [Tiptap](https://tiptap.dev) / ProseMirror, [Mammoth](https://github.com/mwilliamson/mammoth.js),
[docx](https://docx.js.org) and [Lucide](https://lucide.dev) icons.

Changes between releases are listed in the [changelog](CHANGELOG.md).

## License

[Apache 2.0](LICENSE)
