import { expect, test } from '@playwright/test'
import { menu, start } from './helpers.js'

test('tabs keep their own text and undo history, and close without deleting', async ({ page }) => {
  const errors = await start(page)
  const doc = page.locator('.ProseMirror')
  const tabs = page.getByRole('tab')
  await page.getByLabel('Document title').fill('One')
  await doc.click()
  await page.keyboard.type('first')
  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(tabs).toHaveCount(2)
  await page.getByLabel('Document title').fill('Two')
  await doc.click()
  await page.keyboard.type('second')
  await expect(tabs).toHaveText(['One', 'Two'])

  await tabs.filter({ hasText: 'One' }).click()
  await expect(doc).toHaveText('first')
  // Focus moves to the editor a frame after the tab is clicked.
  await expect(doc).toBeFocused()
  await page.keyboard.press('Control+z')
  await expect(doc).toHaveText('')
  await page.keyboard.press('Control+y')
  await page.keyboard.press('Control+Alt+ArrowRight')
  await expect(doc).toHaveText('second')

  await page.reload()
  await expect(tabs).toHaveText(['One', 'Two'])
  await expect(doc).toHaveText('second')

  await page.getByRole('button', { name: 'Close Two' }).click()
  await expect(tabs).toHaveText(['One'])
  await expect(doc).toHaveText('first')
  await menu(page, 'File', 'Close document')
  await expect(tabs).toHaveCount(0)
  const home = page.getByRole('region', { name: 'Documents' })
  await expect(home).toBeVisible()
  await expect(home.getByRole('button', { name: 'Back to editor' })).toBeHidden()
  await expect(home.locator('li b')).toHaveCount(2)

  await page.reload()
  await home.getByRole('button', { name: /^Two/ }).click()
  await expect(doc).toHaveText('second')
  await expect(tabs).toHaveText(['Two'])
  expect(errors).toEqual([])
})

test('several files open at once, each in its own tab', async ({ page }) => {
  const errors = await start(page)
  const chooser = page.waitForEvent('filechooser')
  await menu(page, 'File', 'Open a file…')
  await (await chooser).setFiles(['alpha', 'beta'].map((name) =>
    ({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(`text of ${name}`) })))
  await expect(page.getByRole('tab')).toHaveText(['alpha', 'beta'])
  await page.getByRole('tab', { name: 'alpha' }).click()
  await expect(page.locator('.ProseMirror')).toHaveText('text of alpha')
  expect(errors).toEqual([])
})

test('a tab can be right-clicked to choose what to close', async ({ page }) => {
  const errors = await start(page)
  const tabs = page.getByRole('tab')
  const field = page.getByLabel('Document title')
  const title = async (value) => {
    await expect(field).toHaveValue('Untitled document')
    await field.fill(value)
    await page.keyboard.press('Tab')
  }
  const add = async (value) => {
    await page.getByRole('button', { name: 'New tab' }).click()
    await title(value)
    await expect(page.getByRole('tab', { name: value })).toBeVisible()
  }
  const choose = async (tab, item) => {
    await page.getByRole('tab', { name: tab }).click({ button: 'right' })
    await page.getByRole('menu').getByText(item, { exact: true }).click()
  }
  await title('One')
  for (const name of ['Two', 'Three', 'Four', 'Five']) await add(name)

  await choose('Two', 'Close')
  await expect(tabs).toHaveText(['One', 'Three', 'Four', 'Five'])
  // The document on screen is among those closed, so the clicked one takes its place.
  await choose('Three', 'Close to the right')
  await expect(tabs).toHaveText(['One', 'Three'])
  await expect(field).toHaveValue('Three')

  await add('Six')
  await choose('One', 'Close others')
  await expect(tabs).toHaveText(['One'])
  await expect(field).toHaveValue('One')

  await page.getByRole('tab', { name: 'One' }).click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: 'Close others' })).toBeDisabled()
  await expect(page.getByRole('menuitem', { name: 'Close to the right' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  await add('Seven')
  await choose('Seven', 'Close all')
  await expect(tabs).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Recent documents' })).toBeVisible()
  // Closing is not deleting.
  await page.reload()
  for (const name of ['One', 'Two', 'Six', 'Seven']) await expect(page.getByText(name, { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
