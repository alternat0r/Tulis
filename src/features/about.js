import { FileText, ShieldCheck, WifiOff } from 'lucide'
import { commands } from '../core/registry.js'
import { dialog, el, icon } from '../core/ui.js'

const REPOSITORY = 'https://github.com/alternat0r/Tulis'

const HIGHLIGHTS = [
  [ShieldCheck, 'Private', 'Your documents are stored on this device and are never uploaded.'],
  [WifiOff, 'Works offline', 'Install it and keep writing without a connection.'],
  [FileText, 'Your formats', 'Open and download Word, Markdown, web page and plain text files.'],
]

const link = (label, path) => el('a', { href: REPOSITORY + path, target: '_blank', rel: 'noopener' }, label)

export function showAbout() {
  const banner = el('div.about-banner', {},
    el('i.flora.left', { 'aria-hidden': 'true' }), el('i.flora.right', { 'aria-hidden': 'true' }),
    el('img', { src: 'icon.svg', alt: '', width: 72, height: 72 }),
    el('h2', {}, 'Tulis'),
    el('p', {}, 'A word processor that runs in your browser'),
    el('span.about-version', {}, `Version ${__APP_VERSION__}`),
    el('i.border', { 'aria-hidden': 'true' }))
  const body = el('div.about', {}, banner,
    el('p.about-name', {}, '“Tulis” is Malay for “write”.'),
    el('ul', {}, HIGHLIGHTS.map(([glyph, title, text]) =>
      el('li', {}, icon(glyph), el('div', {}, el('strong', {}, title), el('span', {}, text))))),
    el('p.about-links', {},
      el('button', { type: 'button', onclick: (e) => {
        e.target.closest('dialog').close()
        commands.get('docs').run()
      } }, 'Documentation'),
      link('Source code', ''), link('What’s new', '/blob/main/CHANGELOG.md'),
      link('Apache License 2.0', '/blob/main/LICENSE')))
  dialog({ label: 'About Tulis', className: 'about-dialog', body, submit: null, cancel: 'Close' })
}
