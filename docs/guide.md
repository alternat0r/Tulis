# Tulis user guide

Tulis is a word processor that runs entirely in your browser. *Tulis* is Malay for "write". Your documents are
stored on your own device and are never uploaded.

Use it at <https://alternat0r.github.io/Tulis/>.

On a Mac, use **⌘** wherever this guide says **Ctrl**.

## Contents

- [Getting started](#getting-started)
- [The screen](#the-screen)
- [Documents and tabs](#documents-and-tabs)
- [Writing and formatting](#writing-and-formatting)
- [Tables](#tables)
- [Images](#images)
- [Links, footnotes and contents](#links-footnotes-and-contents)
- [Pages and printing](#pages-and-printing)
- [Reviewing](#reviewing)
- [Versions](#versions)
- [Opening and downloading files](#opening-and-downloading-files)
- [Offline use and updates](#offline-use-and-updates)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Privacy and limitations](#privacy-and-limitations)

## Getting started

The documents screen appears on your first visit. Pick a template (**Blank**, **Letter**, **Report**,
**Meeting notes** or **Résumé**) or choose **Open a file**.

![The documents screen with templates, a drop area and recent documents](images/home.jpg)

Start typing. Tulis saves as you go, and the bottom left corner shows **Saved on this device**.

Come back to the documents screen at any time with the **Documents** button or the Tulis logo.

## The screen

![The editor with its menus, toolbar, tabs, page thumbnails and status bar](images/editor.png)

- **Menus** across the top hold every command.
- **Toolbar** below them holds the common ones. Some buttons appear only when they apply, for example when a
  table or image is selected.
- **Tabs** show the documents you have open.
- **Pages** on the left shows a thumbnail of every page. Click one to jump to it. Turn the pane on or off with
  **View ▸ Pages panel**.
- **Status bar** at the bottom shows the saved state, the version, the page and word counts, and the zoom.

**Help ▸ Command palette** (`Ctrl+Shift+P`) finds any command by name. **View ▸ Toggle dark mode** switches
between light and dark.

## Documents and tabs

- **New:** the **+** button beside the tabs, or **File ▸ New document**.
- **Switch:** click a tab, or use `Ctrl+Alt+←` and `Ctrl+Alt+→`. Each tab keeps its own undo history and
  position.
- **Close:** the **×** on a tab, a middle click, or `Ctrl+Alt+W`. Closing never deletes a saved document. A blank
  document you never typed in is discarded.
- **Right-click a tab** to choose **Close**, **Close others**, **Close to the right** or **Close all**.

![The menu shown when a tab is right-clicked](images/tab-menu.png)

The documents screen lists the 20 you opened most recently. Older documents are kept: use the search box to find
them. Each entry has buttons to copy or delete it.

**Deleting** a document also removes its version history and cannot be undone.

## Writing and formatting

Use the toolbar or the **Format** menu.

![The Format menu with its Text submenu](images/format-menu.png)

- **Styles:** Normal text and Heading 1 to 6. Headings build the outline and the table of contents.
- **Text:** bold, italic, underline, strikethrough, subscript, superscript, inline code, font, size, text colour
  and highlight.
- **Paragraphs:** alignment, line spacing, space after, indent and first-line indent.
- **Lists:** bulleted, numbered and checklists. **Increase indent** nests a list item.
- **Blocks:** block quote and code block.
- **Format painter:** click in text with the formatting you want, choose the painter, then select the text to
  change.
- **Clear formatting** returns the selection to plain text.

**Insert** also offers a horizontal line, today's date, special characters and emoji.

## Tables

Choose **Insert ▸ Table**, then set the number of rows and columns and pick a preset style.

With the cursor in a table, the **Table** menu lets you:

- change the **table style** or shade cells
- **Insert** or **Delete** rows, columns, or the whole table
- **merge** and **split** cells
- turn the **header row** or **header column** on or off

Drag the border between two columns to change their width.

## Images

Add a picture with **Insert ▸ Image**, by dragging it onto a page, or by pasting it, such as a screenshot. When
you add a single picture you can crop it first. A picture larger than the page is scaled down to fit.

**Resize** by clicking the image and dragging a corner handle. It keeps its shape, and its size in pixels is
shown while you drag. It cannot be made wider than the page.

**Right-click** an image to crop it, set an exact size, align it, describe it (alternative text) or delete it.
The same choices are under **Format ▸ Image**.

![The menu shown when an image is right-clicked](images/image-menu.png)

In the crop window, drag the handles or the box, or use the arrow keys (with `Shift` to resize).

## Links, footnotes and contents

- **Link** (`Ctrl+K`): select text and give the address. Clear the address to remove a link.
- **Footnote** (`Ctrl+Alt+F`): the note is numbered for you and listed at the end of the document. To edit one,
  select its number and choose **Insert ▸ Footnote** again.
- **Table of contents:** **Insert ▸ Table of contents** lists your headings and follows changes to them.

## Pages and printing

**File ▸ Page setup** sets the paper size (A4, A5, Letter or Legal), orientation, margins, header, footer, page
numbers and spelling language. **Insert ▸ Page break** (`Ctrl+Enter`) starts a new page.

The page fits the width of your screen by default. Change the zoom in the status bar or the **View** menu.

- **Web layout** removes the pages. Narrow screens such as phones use it automatically.
- **Outline** (`Ctrl+Alt+O`) lists the headings so you can jump between them.
- **Focus mode** hides everything but the page. Press `Esc` to leave it.

To make a PDF, choose **File ▸ Print or save as PDF** (`Ctrl+P`) and pick "Save as PDF" in the print window.
Headers, footers and page numbers in print need Chrome or Edge 131 or later.

## Reviewing

**Find and replace** (`Ctrl+F`) can match case or whole words, and accepts regular expressions. Press `Enter` for
the next match and `Shift+Enter` for the previous one.

![The find and replace bar with matches highlighted](images/find.png)

**Comments:** select some text and choose **Insert ▸ Comment** (`Ctrl+Alt+M`). In the comments panel you can
reply, resolve or delete. Show the panel with **View ▸ Comments panel**.

![A comment in the comments panel](images/comments.png)

**Tools** has **Word count** (`Ctrl+Shift+C`) and the spelling check, which uses your browser's dictionary.

## Versions

**File ▸ Save version** (`Ctrl+S`) keeps a named copy of the text as it is now. While you edit, Tulis also takes
one every 10 minutes.

**File ▸ Version history** lets you:

- **Restore** a version (the current text is saved to history first)
- **Open copy** as a separate document
- **Remove** a version

## Opening and downloading files

**Open** with `Ctrl+O`, the **Open a file** button, or by dragging files onto the window. Each opens in its own
tab. Tulis reads `.docx`, `.md`, `.html`, `.txt` and `.tulis`, and warns you before opening a file over 50 MB.

**File ▸ Download as** writes:

| Format | Use it for |
| --- | --- |
| Word (`.docx`) | Sharing with Microsoft Word and similar |
| Tulis (`.tulis`) | Backing up: keeps everything except version history |
| Web page (`.html`) | Publishing or viewing in a browser |
| Markdown (`.md`) | Plain-text writing tools |
| Plain text (`.txt`) | Text only |

Opening a `.docx` keeps text, headings, lists, tables, images, links and footnotes. It does not keep fonts,
colours, alignment, page setup, headers, footers or comments.

## Offline use and updates

After your first visit Tulis works without a network. Your browser may offer to **install** it as an app.

When a new version is ready, a notice offers to **Refresh**. Your work is saved before the page reloads.

## Keyboard shortcuts

Press `Ctrl+/` in Tulis for the full list.

| Action | Keys |
| --- | --- |
| New document | `Ctrl+Alt+N` |
| Open a file | `Ctrl+O` |
| Save version | `Ctrl+S` |
| Print or save as PDF | `Ctrl+P` |
| Undo, redo | `Ctrl+Z`, `Ctrl+Y` |
| Find and replace | `Ctrl+F` |
| Bold, italic, underline | `Ctrl+B`, `Ctrl+I`, `Ctrl+U` |
| Heading 1 to 6, normal text | `Ctrl+Alt+1` to `6`, `Ctrl+Alt+0` |
| Numbered, bulleted, check list | `Ctrl+Shift+7`, `8`, `9` |
| Link | `Ctrl+K` |
| Comment | `Ctrl+Alt+M` |
| Footnote | `Ctrl+Alt+F` |
| Page break | `Ctrl+Enter` |
| Command palette | `Ctrl+Shift+P` |

## Privacy and limitations

Documents live in this browser only. **Clearing site data deletes them**, so download the ones you want to keep.

- Page breaks fall between blocks. A paragraph or table taller than the space left moves to the next page whole,
  and one taller than a page runs over the edge on screen.
- Footnotes are listed at the end of the document on screen and in PDF. In `.docx` they are real page footnotes.
- There is no tracked changes, mail merge or real-time collaboration.
