import { expect, test } from '@playwright/test'
import { E2E_EMAIL } from './global-setup'
import { openHistoryRow, openOtherFields, signIn, uniquePlate } from './helpers'

// Step 08 · v1 features that the journeys in cuj.spec.ts do not reach
// (feature-inventory.md F-06, F-08, F-28, F-29, F-39). See regression-report.md.

test('the app can still be installed: manifest and icons are served to anyone (F-08)', async ({ request }) => {
  test.skip(test.info().project.name !== 'desktop', 'no screen involved')
  const r = await request.get('/manifest.json')
  expect(r.status()).toBe(200)
  const manifest = (await r.json()) as { name: string; start_url: string; display: string; icons: Array<{ src: string }> }
  expect(manifest).toMatchObject({ name: 'ล้างขัด', start_url: '/', display: 'standalone' })
  expect(manifest.icons.length).toBeGreaterThan(0)
  for (const icon of manifest.icons) {
    const i = await request.get(icon.src)
    expect(i.status(), icon.src).toBe(200)
    expect(i.headers()['content-type'], icon.src).toContain('image/')
  }
})

test('the chosen theme applies at once and is remembered (F-06)', async ({ page }) => {
  await signIn(page)
  await page.goto('/more')
  const themes = page.getByRole('main').getByRole('radiogroup', { name: 'ธีม' })
  const dark = themes.getByRole('radio', { name: 'มืด' })
  await expect(themes.getByRole('radio', { name: 'สว่าง' })).toBeChecked() // the default
  await dark.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(dark).toBeChecked()
})

test('brand, customer and who saved a record come back; the customer is offered next time (F-28, F-29, F-39)', async ({ page }, info) => {
  const plate = uniquePlate(info, 'R')
  const customer = `E2E ร้าน ${info.project.name} ${Date.now() % 100000}`
  await signIn(page)
  await page.goto('/add')
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('180')
  await page.getByRole('combobox', { name: 'ลูกค้า' }).fill(customer)
  await page.getByRole('combobox', { name: 'ยี่ห้อ' }).fill('hon')
  await page.getByRole('option', { name: 'HONDA' }).click()
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page).toHaveURL('/')

  // The record keeps the brand and customer, and says who saved it (audit, F-39)
  await page.goto(`/history?q=${encodeURIComponent(plate)}`)
  const edit = await openHistoryRow(page, new RegExp(plate))
  await expect(edit).toContainText(new RegExp(`เพิ่มโดย ${E2E_EMAIL.replace('.', '\\.')} `))
  await openOtherFields(edit)
  await expect(edit.getByRole('combobox', { name: 'ยี่ห้อ' })).toHaveValue('HONDA')
  await expect(edit.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue(customer)

  // Recent customers live on this device: the next new record offers the name in one tap
  await page.goto('/add')
  if (info.project.name === 'phone') await page.getByRole('group', { name: 'ลูกค้าล่าสุด' }).getByRole('button', { name: customer }).click()
  else {
    await page.getByRole('combobox', { name: 'ลูกค้า' }).click()
    await page.getByRole('option', { name: customer }).click()
  }
  await expect(page.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue(customer)
})

test('the dashboard still works when the chart cannot be shown (D-11)', async ({ page }) => {
  // The chart is part of the page now, with no file of its own to lose; its figures still can be
  await signIn(page)
  const net = page.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })
  await expect(net).toContainText('฿')
  await page.route('**/rest/v1/rpc/daily_series*', (route) => route.abort('internetdisconnected'))
  await page.getByRole('button', { name: /^อัปเดตข้อมูล/ }).click()
  await expect(page.getByText('โหลดกราฟไม่สำเร็จ')).toBeVisible()
  await expect(net).toContainText('฿')
  await expect(page.getByRole('region', { name: 'รายการวันนี้' })).toBeVisible()

  await page.unroute('**/rest/v1/rpc/daily_series*')
  await page.getByRole('region', { name: 'รายรับ-รายจ่าย' }).getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await expect(page.getByText('โหลดกราฟไม่สำเร็จ')).toBeHidden()
})

test('a history search typed before the page is ready stays and filters (D-08, ADR-31)', async ({ page }) => {
  await signIn(page)
  // The page arrives with this month's rows (ADR-31) and looks ready before the scripts run
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    await held
    await route.continue().catch(() => {})
  })
  await page.goto('/history', { waitUntil: 'domcontentloaded' })
  const search = page.getByRole('searchbox', { name: /ค้นหาทะเบียน/ })
  await search.fill('ไม่มีทะเบียนนี้แน่นอน')
  release()
  await expect(page).toHaveURL(/q=/)
  await expect(search).toHaveValue('ไม่มีทะเบียนนี้แน่นอน')
})

test('what is typed before the page is ready stays in the form and is saved (D-08)', async ({ page }, info) => {
  const plate = uniquePlate(info, 'T')
  await signIn(page)
  // Hold the scripts: the form stays exactly as the server sent it, as on a slow phone
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    await held
    await route.continue().catch(() => {})
  })
  await page.goto('/add', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByLabel('ราคา', { exact: true }).fill('250')
  release()
  const save = page.getByRole('button', { name: 'บันทึก', exact: true })
  await expect(save).toBeEnabled()
  // The first tap after the page was ready used to wipe what was typed before it
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await expect(page.getByLabel(/^ป้ายทะเบียน/)).toHaveValue(plate)
  await expect(page.getByLabel('ราคา', { exact: true })).toHaveValue('250')
  await save.click()
  await expect(page).toHaveURL('/')
  await page.goto(`/history?q=${encodeURIComponent(plate)}`)
  await expect(page.getByRole('button', { name: new RegExp(plate) })).toBeVisible()
})
