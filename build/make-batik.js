// Draws the batik artwork used on the documents screen and behind the app bar. Run: node build/make-batik.js
import { writeFile } from 'node:fs/promises'

const INDIGO = '#5b4bc4'
const ROSE = '#c2417d'
const PLUM = '#8a2f73'
const GOLD = '#c98a1c'
const TEAL = '#2f8f86'

const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)].map((n) => n.toFixed(1)).join(' ')
const around = (n, fn) => Array.from({ length: n }, (_, i) => fn((i * 360) / n, i)).join('')
/** Dots like the ones a canting leaves along an outline. */
const dots = (cx, cy, r, n, size, fill) => around(n, (a) => {
  const [x, y] = polar(r, (a * Math.PI) / 180).split(' ').map(Number)
  return `<circle cx="${cx + x}" cy="${cy + y}" r="${size}" fill="${fill}"/>`
})

/** Bunga raya: five scalloped petals, veins, and a long stamen. */
function hibiscus(x, y, size, turn, petal, heart) {
  const shape = 'M0 0C-30 -28-72 -62-52 -92C-42 -108-24 -96-14 -104C-6 -116 8 -116 16 -104C26 -96 44 -108 54 -90C72 -60 30 -28 0 0Z'
  const veins = [-30, -15, 0, 15, 30].map((v) => `<path d="M0 -8Q${v / 2} -50 ${v} -86" />`).join('')
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">
${around(5, (a) => `<g transform="rotate(${a})"><path d="${shape}" fill="${petal}" stroke="${GOLD}" stroke-width="2.5"/><g fill="none" stroke="${GOLD}" stroke-width="1.4" stroke-linecap="round">${veins}</g></g>`)}
<circle r="20" fill="${heart}"/>${dots(0, 0, 27, 12, 2.6, GOLD)}
<path d="M0 0Q28 -26 66 -84" fill="none" stroke="${GOLD}" stroke-width="7" stroke-linecap="round"/>
${[[66, -84], [54, -84], [68, -72], [76, -92], [60, -96]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5.5" fill="${GOLD}"/>`).join('')}
</g>`
}

function leaf(x, y, size, turn, fill) {
  const ribs = [25, 50, 75].map((d) => `M0 -${d}Q-12 -${d + 10}-22 -${d + 16}M0 -${d}Q12 -${d + 10} 22 -${d + 16}`).join('')
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">
<path d="M0 0C-44 -26-40 -86 0 -122C40 -86 44 -26 0 0Z" fill="${fill}" stroke="${GOLD}" stroke-width="2"/>
<path d="M0 -4L0 -108${ribs}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/></g>`
}

/** Five round petals, the small flowers scattered between the large ones. */
const blossom = (x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size})">
${around(5, (a) => `<ellipse cx="0" cy="-14" rx="8" ry="13" fill="${fill}" transform="rotate(${a})"/>`)}<circle r="7" fill="${GOLD}"/></g>`

/** Awan larat: the trailing, curling vine. */
const vine = (d) => `<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>`

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${body}\n</svg>\n`

const cluster = svg(440, 640, [
  vine('M-10 250C90 250 110 330 100 400C92 470 30 470 36 422C40 392 80 398 74 422'),
  vine('M60 150C170 90 270 130 270 200C270 250 210 252 208 214C207 190 240 186 242 208'),
  vine('M70 280C150 300 200 370 170 430C150 472 108 452 124 428'),
  vine('M-10 500C60 480 130 520 120 590C114 624 72 620 78 592C80 578 98 578 98 590'),
  vine('M100 40C180 -6 280 10 316 60'),
  leaf(120, 170, 1.15, 74, TEAL),
  leaf(100, 260, 1.25, 152, TEAL),
  leaf(70, 250, 0.85, 215, INDIGO),
  leaf(20, 470, 0.95, 40, TEAL),
  leaf(150, 90, 0.8, 100, INDIGO),
  hibiscus(70, 180, 1.35, -12, ROSE, PLUM),
  hibiscus(40, 570, 0.62, 30, INDIGO, PLUM),
  blossom(215, 330, 1.2, ROSE),
  blossom(118, 410, 0.85, INDIGO),
  blossom(300, 110, 0.95, ROSE),
  blossom(180, 545, 0.7, TEAL),
  dots(215, 330, 34, 10, 2.5, GOLD),
  dots(300, 110, 30, 9, 2.2, GOLD),
].join('\n'))

/** Pucuk rebung: the bamboo-shoot triangles that border a batik sarong. Tiles sideways. */
const border = svg(56, 62, `<path d="M0 3H56" stroke="${GOLD}" stroke-width="2"/>${[7, 21, 35, 49].map((x) => `<circle cx="${x}" cy="10" r="2.4" fill="${ROSE}"/>`).join('')}
<path d="M2 58L28 16L54 58Z" fill="${INDIGO}" stroke="${GOLD}" stroke-width="2"/>
<path d="M12 56L28 30L44 56Z" fill="${TEAL}"/>
<path d="M20 55L28 42L36 55Z" fill="${GOLD}"/>
<path d="M28 58L40 38M28 58L16 38" stroke="${GOLD}" stroke-opacity=".5"/>
<path d="M-6 58L0 48L6 58ZM50 58L56 48L62 58Z" fill="${ROSE}"/>
<path d="M0 60H56" stroke="${GOLD}" stroke-width="2"/>`)

/** Kawung: four-petal lattice, the fine ground under the motifs of the app bar. */
const kawung = (w, h, step) => {
  const out = []
  for (let x = 0; x <= w; x += step) {
    for (let y = 0; y <= h; y += step) {
      out.push(around(4, (a) => `<ellipse cx="0" cy="${-step / 4}" rx="${step / 8}" ry="${step / 4}" transform="translate(${x} ${y}) rotate(${a + 45}) "/>`))
      out.push(`<circle cx="${x + step / 2}" cy="${y + step / 2}" r="2"/>`)
    }
  }
  return `<g fill="none" stroke="${INDIGO}" stroke-width="1">${out.join('')}</g>`
}

/** A band that tiles sideways: two vines crossing, with flowers where they part. */
const band = svg(360, 72, [
  kawung(360, 72, 24),
  vine('M0 36C45 4 135 4 180 36S315 68 360 36'),
  vine('M0 36C45 68 135 68 180 36S315 4 360 36'),
  leaf(46, 16, 0.2, -62, TEAL),
  leaf(134, 56, 0.2, 118, TEAL),
  leaf(226, 16, 0.2, 62, INDIGO),
  leaf(314, 56, 0.2, -118, INDIGO),
  hibiscus(90, 38, 0.3, -8, ROSE, PLUM),
  hibiscus(270, 38, 0.3, 14, INDIGO, PLUM),
  // Drawn at both edges so that the two halves meet when tiled.
  ...[0, 360].map((x) => blossom(x, 36, 0.62, ROSE) + dots(x, 36, 19, 10, 1.5, GOLD)),
  blossom(180, 36, 0.62, TEAL),
  dots(180, 36, 19, 10, 1.5, GOLD),
  ...[[48, 62], [132, 10], [228, 62], [312, 10]].map(([x, y]) => blossom(x, y, 0.3, PLUM)),
].join('\n'))

const dir = new URL('../src/assets/', import.meta.url)
await writeFile(new URL('batik-flora.svg', dir), cluster)
await writeFile(new URL('batik-border.svg', dir), border)
await writeFile(new URL('batik-band.svg', dir), band)
