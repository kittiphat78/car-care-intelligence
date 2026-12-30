import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { openHistoryRow } from '../e2e/helpers'
import { version } from '../package.json'

// Release-candidate checks on a Vercel Preview + staging (see playwright.config.ts).

const PRODUCTION_HOST = 'car-care-intelligence-53wd.vercel.app'
const PRODUCTION_REF = 'fgzeaxntmvirrrsqpmeu'
const STAGING_REF = 'mfgucpntfiokqygzrhtt'
const EMAIL = process.env.STAGING_EMAIL ?? ''
const PASSWORD = process.env.STAGING_PASSWORD ?? ''

test.beforeAll(() => {
  const host = new URL(process.env.PREVIEW_URL ?? 'http://invalid').hostname
  if (!process.env.PREVIEW_URL || host === PRODUCTION_HOST || !host.endsWith('.vercel.app')) {
    throw new Error(`Refusing to run: PREVIEW_URL must be a Vercel Preview, not ${host}`)
  }
  if (!EMAIL || !PASSWORD) throw new Error('Set STAGING_EMAIL and STAGING_PASSWORD')
})

/**
 * Opens the protected Preview once with the bypass secret; Vercel answers with a cookie,
 * so later requests need nothing extra. (A header on every request reached other sites
 * too and broke their CORS checks; intercepting requests confused WebKit.)
 */
async function unlock(page: Page) {
  const secret = encodeURIComponent(process.env.PREVIEW_BYPASS ?? '')
  await page.goto(`/login?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=samesitenone`)
}

test.beforeEach(async ({ page }) => {
  await unlock(page)
})

/** Known Preview/browser messages that are not app errors (recorded in preview-test-results.md) */
const KNOWN = [
  /vercel\.live/, // Vercel Toolbar, injected on Preview deployments only, blocked by our CSP
  /interactive-widget/, // Safari ignores this viewport key (S03-05)
  /realtime|websocket/i, // realtime is off
  // WebKit reports requests cancelled by moving to the next page this way; Chromium (phone,
  // desktop) shows no such errors for the same flows
  /due to access control checks/,
]

// Always 5 digits: a shorter number made a plate like "ฮข D801", which is not a plate shape
const tag = (info: TestInfo) => `RC${info.project.name[0].toUpperCase()}${String(Date.now() % 100000).padStart(5, '0')}`

/** Every Supabase request of the page must go to staging, never production */
function watchDatabase(page: Page) {
  const hosts = new Set<string>()
  page.on('request', (r) => {
    const h = new URL(r.url()).hostname
    if (h.endsWith('.supabase.co')) hosts.add(h)
  })
  return () => {
    expect([...hosts].filter((h) => h.startsWith(PRODUCTION_REF)), 'requests to the production database').toEqual([])
    return [...hosts]
  }
}

/** Console errors and CSP violations */
function watchConsole(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' && !KNOWN.some((k) => k.test(m.text()))) problems.push(m.text().slice(0, 200))
  })
  page.on('pageerror', (e) => {
    if (!KNOWN.some((k) => k.test(e.message))) problems.push(`pageerror: ${e.message.slice(0, 200)}`)
  })
  return problems
}

async function signIn(page: Page) {
  await page.goto('/login')
  await expect(page.getByRole('status').filter({ hasText: 'ระบบทดสอบ' })).toBeVisible()
  await page.getByLabel('อีเมล', { exact: true }).fill(EMAIL)
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await page.waitForURL((u) => u.pathname === '/')
  await dashboardShown(page)
}

/**
 * The dashboard itself is on screen, not just its URL. Since v2.2.1 the URL changes at
 * once and the page follows: a page.goto() in between makes Safari cancel the page's
 * request, and Next.js then loads "/" in full, which cuts the goto short (K-20).
 */
async function dashboardShown(page: Page) {
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('region', { name: 'เงินสดสุทธิวันนี้' })).toBeVisible()
}

/** Nothing on screen waits for its data. On a phone /add keeps the place of the day's list without showing it. */
const ready = (page: Page) =>
  page.waitForFunction(() => ![...document.querySelectorAll('[aria-busy="true"]')].some((e) => e.getClientRects().length > 0), null, { timeout: 30000 })

const toast = (page: Page, text: string | RegExp) => page.getByRole('status').filter({ hasText: text })

test('environment: Preview label, staging database, version, security headers', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'desktop', 'once')
  const db = watchDatabase(page)
  await signIn(page)
  await page.goto('/more')
  // The version this release candidate is built from, not a fixed number
  await expect(page.getByRole('main')).toContainText(version)
  const hosts = db()
  expect(hosts.some((h) => h.startsWith(STAGING_REF)), `talks to staging (${hosts.join(', ')})`).toBe(true)
  const r = await request.get('/login', { headers: { 'x-vercel-protection-bypass': process.env.PREVIEW_BYPASS ?? '' }, maxRedirects: 0 })
  expect(r.status()).toBe(200)
  const csp = r.headers()['content-security-policy'] ?? ''
  expect(csp).toContain("frame-ancestors 'none'")
  expect(csp).not.toContain('unsafe-eval')
  info.annotations.push({ type: 'database hosts', description: hosts.join(', ') })
})

test('CUJ: record, see, edit and delete income; record and delete an expense', async ({ page }, info) => {
  const plate = tag(info)
  const db = watchDatabase(page)
  const problems = watchConsole(page)
  await signIn(page)
  await page.goto('/add')
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('111')
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await dashboardShown(page)
  await expect(toast(page, `บันทึก ${plate} ฿111 แล้ว`)).toBeVisible()
  await page.goto(`/history?q=${encodeURIComponent(plate)}`)
  const edit = await openHistoryRow(page, new RegExp(plate))
  await edit.getByLabel('ราคา', { exact: true }).fill('222')
  await edit.getByRole('button', { name: 'บันทึกการแก้ไข' }).click()
  await expect(toast(page, 'บันทึกการแก้ไขแล้ว')).toBeVisible()
  const changed = { name: new RegExp(`${plate}.*฿222`) }
  await expect(page.getByRole('button', changed).or(page.getByRole('row', changed))).toBeVisible()
  await (await openHistoryRow(page, new RegExp(plate))).getByRole('button', { name: 'ลบ', exact: true }).click()
  await page.getByRole('button', { name: 'ลบรายการ' }).click()
  await expect(toast(page, `ลบ ${plate} ฿222 แล้ว`)).toBeVisible()
  // The dialog removes ?edit= from the address; let that finish before leaving the page
  await expect(page).not.toHaveURL(/edit=/)

  const title = `ทดสอบ ${plate}`
  await page.goto('/add?type=expense')
  await page.getByLabel(/^จำนวนเงินที่จ่าย/).fill('33')
  await page.getByLabel(/^จ่ายค่าอะไร/).fill(title)
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await dashboardShown(page)
  await expect(toast(page, `บันทึกรายจ่าย ${title} ฿33 แล้ว`)).toBeVisible()
  await page.goto(`/history?tab=expense&q=${encodeURIComponent(plate)}`)
  await (await openHistoryRow(page, new RegExp(plate))).getByRole('button', { name: 'ลบ', exact: true }).click()
  await page.getByRole('button', { name: 'ลบรายการ' }).click()
  await expect(page.getByRole('main').getByText(/^ไม่พบในปี/)).toBeVisible()
  db()
  expect(problems, 'console errors').toEqual([])
})

test('CUJ: unpaid job → debts → bill PDF → settle', async ({ page }, info) => {
  const plate = tag(info)
  const customer = `ทดสอบ RC ${plate}`
  const db = watchDatabase(page)
  await signIn(page)
  await page.goto('/add')
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('444')
  await page.getByRole('radio', { name: 'ค้างชำระ' }).click()
  await page.getByRole('combobox', { name: 'ลูกค้า' }).fill(customer)
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await dashboardShown(page)
  // The toast says the database has it; a page loaded from the server before that is right not to show it
  await expect(toast(page, /บันทึก .+ แล้ว/).first()).toBeVisible()
  await page.goto('/debts')
  const card = page.getByRole('article', { name: customer })
  await expect(card).toContainText('฿444')
  // On desktop the buttons stand beside the names, for the chosen customer
  await card.getByRole('button', { name: customer, exact: true }).click()
  const download = page.waitForEvent('download')
  await card.getByRole('button', { name: `สร้างบิล ${customer}` }).click()
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/)
  await toast(page, `สร้างบิล ${customer} แล้ว`).getByRole('button', { name: 'ปิดการแจ้งเตือน' }).click()
  await card.getByRole('button', { name: `เคลียร์ยอด ${customer}` }).click()
  await page.getByRole('alertdialog', { name: `เคลียร์ยอด ${customer}` }).getByRole('button', { name: 'ยืนยันรับเงินแล้ว' }).click()
  await expect(toast(page, `เคลียร์ยอด ${customer} ฿444 แล้ว`)).toBeVisible()
  await expect(page).not.toHaveURL(/settle=/)
  // The page refreshes the nav badge after the dialog closed (D-12); leave once that is done
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  await expect(page).not.toHaveURL(/settle=/)
  // Clean up: delete the settled record
  await page.goto(`/history?q=${encodeURIComponent(plate)}`)
  await (await openHistoryRow(page, new RegExp(plate))).getByRole('button', { name: 'ลบ', exact: true }).click()
  await page.getByRole('button', { name: 'ลบรายการ' }).click()
  await expect(page.getByRole('main').getByText(/^ไม่พบในปี/)).toBeVisible()
  db()
})

test('CUJ: customer directory: add, find, call, edit; plate hint on /add; call from debts; history; delete (v2.2.0)', async ({ page }, info) => {
  const id = tag(info)
  const name = `ทดสอบ ${id}`
  // A full plate is unique in the directory: letters per project, digits per run
  const plate = `${{ phone: 'ฮก', desktop: 'ฮข', iphone: 'ฮค' }[info.project.name] ?? 'ฮฆ'} ${id.slice(-4)}`
  const db = watchDatabase(page)
  const problems = watchConsole(page)
  await signIn(page)
  await page.goto('/customers')
  await ready(page).catch(() => {})
  await page.getByRole('button', { name: 'เพิ่มลูกค้า' }).first().click()
  const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
  await form.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(name)
  await form.getByRole('textbox', { name: 'เบอร์โทร', exact: true }).fill('080-000-0001')
  await form.getByRole('button', { name: 'เพิ่มอีกเบอร์' }).click()
  await form.getByRole('textbox', { name: 'เบอร์ 2' }).fill('080-000-0002')
  await form.getByRole('textbox', { name: 'ทะเบียนรถ' }).fill(plate)
  await form.getByRole('button', { name: /^ประเภทรถ ยี่ห้อ รุ่น และสี/ }).click()
  await form.getByLabel('ยี่ห้อ').selectOption('toyota')
  await form.getByRole('textbox', { name: 'รุ่น' }).fill('Vios')
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expect(toast(page, `เพิ่มลูกค้า ${name} แล้ว`)).toBeVisible()
  await expect(page.getByText('TOYOTA Vios', { exact: true })).toBeVisible()
  // Phones: the customer's page. From 700px: the card beside the names
  const shown = info.project.name === 'desktop' ? page.getByRole('region', { name, exact: true }) : page.getByRole('main')
  await expect(page.getByRole('heading', { level: info.project.name === 'desktop' ? 2 : 1, name })).toBeVisible()
  await expect(shown.getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toHaveAttribute('href', 'tel:0800000001')

  // Find by part of the plate (the number is shared by every test customer)
  await page.goto('/customers')
  await page.getByRole('searchbox', { name: 'ค้นหาชื่อ เบอร์ หรือทะเบียน' }).fill(plate.replace(' ', ''))
  const names = page.getByRole('list', { name: 'รายชื่อลูกค้า' })
  const inList = names.getByRole(info.project.name === 'desktop' ? 'button' : 'link', { name, exact: true })
  await expect(names.getByText(`ตรงกับทะเบียน ${plate}`)).toBeVisible()
  await inList.click()

  await page.getByRole('button', { name: 'แก้ไข', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'แก้ไขลูกค้า' })
  await edit.getByRole('textbox', { name: 'เบอร์ 2' }).fill('080-000-0003')
  await edit.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expect(toast(page, 'บันทึกการแก้ไขแล้ว')).toBeVisible()
  await expect(shown.getByRole('link', { name: `โทร 080-000-0003 ${name}` })).toBeVisible()

  // Phase 3: /add names the customer of a plate; the debts card calls them
  await page.goto('/add')
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByRole('button', { name: `ใช้ชื่อ ${name}` }).click()
  await page.getByLabel(/^ป้ายทะเบียน/).fill(id) // a plate the clean-up step knows
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('1')
  await page.getByRole('radio', { name: 'ค้างชำระ' }).click()
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await dashboardShown(page)
  // The toast says the database has it; a page loaded from the server before that is right not to show it
  await expect(toast(page, /บันทึก .+ แล้ว/).first()).toBeVisible()
  await page.goto('/debts')
  const debt = page.getByRole('article', { name })
  await debt.getByRole('button', { name, exact: true }).click()
  await expect(debt.getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toHaveAttribute('href', 'tel:0800000001')
  // Phase 3b: the customer page counts the job (matched by the name)
  await page.goto('/customers')
  await page.getByRole('searchbox').fill(name)
  await inList.click()
  const history = page.getByRole('region', { name: 'ประวัติการมาใช้บริการ' })
  await expect(history).toContainText('1 ครั้ง')
  await expect(history).toContainText('ค้างชำระ 1 คัน฿1')
  await page.goto(`/history?q=${encodeURIComponent(id)}`)
  await (await openHistoryRow(page, new RegExp(id))).getByRole('button', { name: 'ลบ', exact: true }).click()
  await page.getByRole('button', { name: 'ลบรายการ' }).click()
  await expect(page.getByRole('main').getByText(/^ไม่พบในปี/)).toBeVisible()
  await page.goto('/customers')
  await page.getByRole('searchbox').fill(name)
  await inList.click()

  await page.getByRole('button', { name: 'ลบลูกค้า' }).click()
  const confirm = page.getByRole('alertdialog', { name: `ลบ ${name} ใช่ไหม` })
  await expect(confirm).toContainText('ประวัติการล้างรถไม่ถูกลบ')
  await confirm.getByRole('button', { name: 'ลบลูกค้า' }).click()
  await expect(toast(page, `ลบ ${name} แล้ว`)).toBeVisible()
  await page.getByRole('searchbox').fill(name)
  await expect(page.getByText(`ไม่พบ “${name}”`)).toBeVisible()
  db()
  expect(problems, 'console errors').toEqual([])
})

test('CUJ: export Excel, every page loads, no console errors, accessible, fits 320 px', async ({ page }, info) => {
  const db = watchDatabase(page)
  const problems = watchConsole(page)
  await signIn(page)
  await page.goto('/history')
  // A tap before the page is ready is lost (D-08); wait like a person waits for the list
  await ready(page)
  await page.getByRole('button', { name: 'ส่งออก Excel' }).click()
  const dialog = page.getByRole('dialog', { name: 'ส่งออก Excel' })
  // From January: the current month alone may have no records yet (nothing to download)
  await dialog.getByLabel('ตั้งแต่', { exact: true }).selectOption(`${new Date().getFullYear()}-1`)
  await expect(dialog).toContainText(/พบ [1-9][\d,]* รายการ/)
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'ดาวน์โหลด Excel' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/)
  if (info.project.name !== 'desktop') await page.setViewportSize({ width: 320, height: 640 })
  const issues: string[] = []
  for (const path of ['/', '/add', '/add?type=expense', '/debts', '/history', '/customers', '/customers?new=1', '/more']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await ready(page).catch(() => {})
    // The save buttons change colour once the page is ready; halfway there is not what a person reads
    if (path.startsWith('/add')) await expect(page.getByRole('button', { name: 'บันทึก', exact: true })).toBeEnabled()
    // A dialog opened by the URL (?new=1) slides in; its colours are a blend until it stops
    await page
      .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 5000 })
      .catch(() => {})
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) issues.push(`${path}: ${wide}px too wide`)
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).options({ rules: { 'label-content-name-mismatch': { enabled: true } } }).analyze()
    for (const v of axe.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) issues.push(`${path}: ${v.id}`)
  }
  expect(issues).toEqual([])
  db()
  expect(problems, 'console errors').toEqual([])
})

test('sign out on this device only, then protected pages ask to sign in', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'once')
  await signIn(page)
  const other = await (await browser.newContext({ ...info.project.use })).newPage()
  await unlock(other) // a second device needs the bypass cookie too
  await signIn(other)
  await page.goto('/more?logout=1')
  await page.getByRole('alertdialog', { name: 'ออกจากระบบใช่ไหม' }).getByRole('button', { name: 'ออกจากระบบ' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/history')
  await expect(page).toHaveURL(/\/login\?next=%2Fhistory$/)
  await other.goto('/history')
  await expect(other).toHaveURL(/\/history$/)
  await other.context().close()
})

// Runs last: removes anything a failed run left behind (only this script's own patterns)
test('clean up test data left by earlier runs', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'once')
  await signIn(page)
  for (const [tab, q, mine] of [
    ['income', 'RC', /^RC[PDI]\d{1,5}$/],
    ['expense', 'ทดสอบ RC', /^ทดสอบ RC[PDI]\d{1,5}$/],
  ] as const) {
    for (let i = 0; i < 20; i++) {
      await page.goto(`/history?m=0&tab=${tab}&q=${encodeURIComponent(q)}`)
      await ready(page)
      // The button of a table row is the plate, or the name of what was paid
      const rows = page.locator('main table').getByRole('button', { name: /ดูรายละเอียด/ })
      const names = await rows.evaluateAll((els) => els.map((el) => (el.firstElementChild?.textContent ?? '').trim()))
      const index = names.findIndex((n) => mine.test(n))
      if (index < 0) break
      await rows.nth(index).click()
      await page.getByRole('region', { name: /^แก้ไขราย/ }).getByRole('button', { name: 'ลบ', exact: true }).click()
      await page.getByRole('button', { name: 'ลบรายการ' }).click()
      await expect(page.getByRole('status').filter({ hasText: /^ลบ / })).toBeVisible()
      info.annotations.push({ type: 'removed', description: `${tab}: ${names[index]}` })
    }
  }
  // Customers of the directory CUJ (v2.2.0)
  for (let i = 0; i < 20; i++) {
    await page.goto('/customers')
    // The list loads after the page: counting before that would find nothing to remove
    await page.getByText(/ทั้งหมด \d+ ราย/).waitFor()
    await page.getByRole('searchbox').fill('ทดสอบ RC')
    const link = page.getByRole('list', { name: 'รายชื่อลูกค้า' }).getByRole(info.project.name === 'desktop' ? 'button' : 'link', { name: /^ทดสอบ RC[PDI]\d{1,5}(?!\d)/ }).first()
    if (!(await link.count())) break
    const leftover = ((await link.textContent()) ?? '').trim()
    await link.click()
    await page.getByRole('button', { name: 'ลบลูกค้า' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'ลบลูกค้า' }).click()
    await expect(page.getByRole('status').filter({ hasText: /^ลบ / })).toBeVisible()
    info.annotations.push({ type: 'removed', description: `customer: ${leftover}` })
  }
})
