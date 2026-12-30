// Takes the pictures used in the README and the user guide:
//   SCREENSHOTS=1 npx playwright test screenshots
import { expect, test } from '@playwright/test'
import { menu } from './helpers.js'

const OUT = 'docs/images'
const text = (value, marks) => ({ type: 'text', text: value, ...(marks && { marks }) })
const paragraph = (...content) => ({ type: 'paragraph', content })
const heading = (level, value) => ({ type: 'heading', attrs: { level }, content: [text(value)] })
const cell = (type, value) => ({ type, content: [paragraph(text(value))] })

test.skip(!process.env.SCREENSHOTS, 'only when screenshots are wanted')
test.use({ viewport: { width: 1280, height: 760 } })

async function open(page, name, content, comments = {}) {
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  const data = { format: 'tulis', version: 1, title: name, settings: {}, comments, content: { type: 'doc', content } }
  await (await chooser).setFiles({ name: `${name}.tulis`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await expect(page.getByLabel('Document title')).toHaveValue(name)
}

test('screenshots', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Blank' }).click()

  const picture = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 240 })
    const g = canvas.getContext('2d')
    const sky = g.createLinearGradient(0, 0, 0, 240)
    sky.addColorStop(0, '#4a3aa7')
    sky.addColorStop(1, '#f2a35e')
    g.fillStyle = sky
    g.fillRect(0, 0, 640, 240)
    g.fillStyle = '#ffd98a'
    g.beginPath()
    g.arc(470, 120, 46, 0, Math.PI * 2)
    g.fill()
    for (const [color, points] of [['#2f8f86', [0, 190, 170, 90, 330, 240]], ['#1f5f66', [150, 240, 390, 130, 640, 240]]]) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(points[0], points[1])
      g.lineTo(points[2], points[3])
      g.lineTo(points[4], points[5])
      g.lineTo(0, 240)
      g.fill()
    }
    return canvas.toDataURL('image/png')
  })

  await open(page, 'Meeting notes', [heading(1, 'Meeting notes'), paragraph(text('Agenda and action items.'))])
  await open(page, 'Project report', [
    heading(1, 'Project report'),
    paragraph(text('This report summarises the '), text('first quarter', [{ type: 'bold' }]),
      text(' of the project and what comes next.')),
    heading(2, 'Highlights'),
    { type: 'bulletList', content: ['The team shipped the first release.', 'Feedback from early readers was positive.']
      .map((v) => ({ type: 'listItem', content: [paragraph(text(v))] })) },
    { type: 'image', attrs: { src: picture, alt: 'Hills at sunset', width: 460, align: 'center' } },
    heading(2, 'Budget'),
    { type: 'table', content: [
      { type: 'tableRow', content: ['Item', 'Planned', 'Spent'].map((v) => cell('tableHeader', v)) },
      { type: 'tableRow', content: ['Design', '4,000', '3,650'].map((v) => cell('tableCell', v)) },
      { type: 'tableRow', content: ['Build', '9,500', '9,120'].map((v) => cell('tableCell', v)) },
    ] },
    { type: 'pageBreak' },
    heading(2, 'Next steps'),
    paragraph(text('Plan the second release with the whole team.', [{ type: 'comment', attrs: { id: 'c1' } }])),
  ], { c1: { text: 'Can we agree a date this week?', at: Date.UTC(2026, 11, 30, 3), replies: [] } })

  const shot = async (name, options = {}) => {
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${OUT}/${name}`, animations: 'disabled', ...options })
  }
  const clip = (width, height) => ({ clip: { x: 0, y: 0, width, height } })

  await shot('editor.png')

  await page.getByRole('tab', { name: 'Project report' }).click({ button: 'right' })
  await shot('tab-menu.png', clip(720, 340))
  await page.keyboard.press('Escape')

  await menu(page, 'Format', 'Text')
  await shot('format-menu.png', clip(860, 420))
  await page.keyboard.press('Escape')

  await page.locator('.ProseMirror img').click({ button: 'right' })
  await shot('image-menu.png')
  await page.keyboard.press('Escape')

  await page.keyboard.press('Control+f')
  await page.getByRole('searchbox', { name: 'Find' }).fill('the')
  await shot('find.png')
  await page.getByRole('search').getByRole('button', { name: 'Close' }).click()

  await menu(page, 'View', 'Comments panel')
  await page.locator('.ProseMirror [data-comment]').scrollIntoViewIfNeeded()
  await shot('comments.png')
  await menu(page, 'View', 'Comments panel')

  await page.getByRole('button', { name: 'Documents' }).click()
  await shot('home.jpg', { type: 'jpeg', quality: 85 })
})
