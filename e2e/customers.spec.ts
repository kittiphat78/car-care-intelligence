import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { localSupabase } from './global-setup'
import { expectAccessible, expectSaved, signIn } from './helpers'

// Customer directory v2.2.0 (docs/features/customer-directory.md §10), on a phone and a
// desktop. Test data follows the spec: names "ทดสอบ …", numbers 080-000-000x. Each
// project uses its own name prefix and plate letters, so the two can run side by side.

const toast = (page: Page, text: string | RegExp) => page.getByRole('status').filter({ hasText: text })

function testData(info: TestInfo) {
  const phone = info.project.name === 'phone'
  const n = `${Date.now() % 10000}`.padStart(4, '0')
  const prefix = `ทดสอบ E2E-${phone ? 'P' : 'D'}`
  return {
    prefix,
    name: `${prefix} ${n}`,
    // Full plates (Thai letters + digits) belong to one customer only (M012)
    plate1: `${phone ? 'ฮก' : 'ฮข'} ${n}`,
    plate2: `${phone ? 'ฮง' : 'ฮจ'} ${n}`,
    n,
  }
}

/** Remove what an earlier, failed run of this project left behind (service key, local only) */
async function removeLeftovers(prefix: string) {
  const { url, serviceKey } = localSupabase()
  const r = await fetch(`${url}/rest/v1/customers?name=like.${encodeURIComponent(`${prefix}*`)}`, {
    method: 'DELETE',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  })
  expect(r.ok, 'clean up earlier test customers').toBe(true)
}

/** Remove records of this test (service key, local only) */
async function removeRecords(plate: string) {
  const { url, serviceKey } = localSupabase()
  const r = await fetch(`${url}/rest/v1/records?plate=eq.${encodeURIComponent(plate)}`, {
    method: 'DELETE',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  })
  expect(r.ok, 'clean up test records').toBe(true)
}

const isPhone = (info: TestInfo) => info.project.name === 'phone'

/** A name in the list: on a phone it opens the customer's page, on a desktop it shows them beside the list */
const nameIn = (page: Page, info: TestInfo, name: string) =>
  page.getByRole('list', { name: 'รายชื่อลูกค้า' }).getByRole(isPhone(info) ? 'link' : 'button', { name, exact: true })

const rowOf = (page: Page, info: TestInfo, name: string) =>
  page
    .getByRole('list', { name: 'รายชื่อลูกค้า' })
    .getByRole('listitem')
    .filter({ has: page.getByRole(isPhone(info) ? 'link' : 'button', { name, exact: true }) })

/** The customer shown: their page on a phone, the card beside the names on a desktop */
const shownOf = (page: Page, info: TestInfo, name: string) => (isPhone(info) ? page.getByRole('main') : page.getByRole('region', { name, exact: true }))

async function expectShown(page: Page, info: TestInfo, name: string) {
  await expect(page.getByRole('heading', { level: isPhone(info) ? 1 : 2, name, exact: true })).toBeVisible()
  await expect(page).toHaveURL(isPhone(info) ? /\/customers\/[0-9a-f-]{36}$/ : /\/customers\?(.*&)?who=[0-9a-f-]{36}(&|$)/)
}

test('customer directory: add 2 numbers and 2 vehicles, find, call, edit, delete', async ({ page }, info) => {
  const { prefix, name, plate1, plate2, n } = testData(info)
  await removeLeftovers(prefix)

  // Nothing typed into the search may reach the app's server (ADR-23, AC-02-4)
  const appRequests: string[] = []
  const problems: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http://127.0.0.1:3100')) appRequests.push(decodeURIComponent(r.url()))
  })

  await signIn(page)

  // The way in: the bottom bar (phones) or the side menu (desktop)
  await page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'ลูกค้า' }).click()
  await expect(page).toHaveURL('/customers')
  await expect(page.getByRole('heading', { level: 1, name: 'ลูกค้า' })).toBeVisible()
  // From here on: errors of the customer pages only (not of the dashboard left behind)
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    // The local and CI stacks run without the realtime service the dashboard listens to.
    // Safari (WebKit) reports the viewport's interactive-widget key it does not know (K-02)
    if (m.type() === 'error' && !/realtime\/v1\/websocket|interactive-widget/.test(m.text())) problems.push(`console: ${m.text()}`)
  })
  await expectAccessible(page, info, 'customers')

  // Not found → "add" with the search text as the name (AC-02-5)
  const search = page.getByRole('searchbox', { name: 'ค้นหาชื่อ เบอร์ หรือทะเบียน' })
  await search.fill(name)
  await expect(page.getByText(`ไม่พบ “${name}”`)).toBeVisible()
  await page.getByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' }).click()
  const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
  await expect(form).toBeVisible()
  await expect(form.getByRole('textbox', { name: /ชื่อลูกค้า/ })).toHaveValue(name)

  // 2 numbers and 2 vehicles (AC-01-1)
  await form.getByRole('textbox', { name: 'เบอร์โทร', exact: true }).fill('080-000-0001')
  await form.getByRole('button', { name: 'เพิ่มอีกเบอร์' }).click()
  await form.getByRole('textbox', { name: 'เบอร์ 2' }).fill('080-000-0002')
  await form.getByRole('textbox', { name: 'ชื่อเรียกเบอร์' }).first().fill('เจ้าของ')
  await form.getByRole('textbox', { name: 'ทะเบียนรถ' }).fill(plate1)
  await form.getByRole('button', { name: /^ประเภทรถ ยี่ห้อ รุ่น และสี/ }).click()
  await form.getByRole('radio', { name: 'รถกระบะ' }).click()
  await form.getByLabel('ยี่ห้อ').selectOption('toyota')
  await form.getByRole('textbox', { name: 'รุ่น' }).fill('Hilux Revo')
  await form.getByRole('textbox', { name: 'สี' }).fill('ขาว')
  await form.getByRole('button', { name: 'เพิ่มอีกคัน' }).click()
  await form.getByRole('textbox', { name: 'คันที่ 2' }).fill(plate2)
  await expectAccessible(page, info, 'customer form')
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()

  // The new customer's page, or the card beside the names
  await expect(toast(page, `เพิ่มลูกค้า ${name} แล้ว`)).toBeVisible()
  await expectShown(page, info, name)
  const shown = shownOf(page, info, name)
  await expect(shown.getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toHaveAttribute('href', 'tel:0800000001')
  await expect(shown.getByRole('link', { name: `โทร 080-000-0002 ${name}` })).toHaveAttribute('href', 'tel:0800000002')
  await expect(shown.getByText(plate1, { exact: true })).toBeVisible()
  await expect(shown.getByText(/TOYOTA Hilux Revo ขาว$/)).toBeVisible()
  await expectAccessible(page, info, 'customer page')

  if (isPhone(info)) {
    // Back to the list: the search is still there (AC-02-4)
    await page.getByRole('main').getByRole('link', { name: 'กลับรายชื่อลูกค้า' }).click()
    await expect(page).toHaveURL(/\/customers\?q=/)
    await expect(search).toHaveValue(name)
  } else {
    // The names never left; everybody is in the list again
    await expect(search).toHaveValue('')
    await expect(nameIn(page, info, name)).toHaveAttribute('aria-pressed', 'true')
  }

  // Find by name, part of a number, part of a plate (AC-02-1..3)
  for (const [query, match] of [
    [name.slice(0, -2), name],
    ['000-0002', 'ตรงกับเบอร์ 080-000-0002'],
    [`${plate1.slice(0, 2)}${n.slice(0, 3)}`, `ตรงกับทะเบียน ${plate1}`],
  ]) {
    await search.fill(query)
    await expect(rowOf(page, info, name).getByText(match)).toBeVisible()
  }
  // The call button dials the main number (AC-03-1), except when another one was searched for.
  // On a tablet the names are too narrow for it: the card beside them, checked above, has it
  const narrow = !isPhone(info) && page.viewportSize()!.width < 1200
  if (narrow) await expect(shown.getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toBeVisible()
  else await expect(rowOf(page, info, name).getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toHaveAttribute('href', 'tel:0800000001')

  // Edit: new name, one vehicle less (AC-06-1); the dialog is in the URL (AC-06-3)
  await nameIn(page, info, name).click()
  await expectShown(page, info, name)
  await page.getByRole('button', { name: 'แก้ไข', exact: true }).click()
  await expect(page).toHaveURL(/[?&]edit=customer(%3A|:)/)
  const edit = page.getByRole('dialog', { name: 'แก้ไขลูกค้า' })
  await edit.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(`${name} แก้`)
  await edit.getByRole('button', { name: 'ลบคันที่ 2' }).click()
  await edit.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expect(toast(page, 'บันทึกการแก้ไขแล้ว')).toBeVisible()
  await expect(page.getByRole('heading', { level: isPhone(info) ? 1 : 2, name: `${name} แก้`, exact: true })).toBeVisible()
  await expect(page.getByText(plate2)).toHaveCount(0)

  // Delete after a confirmation that says what goes and what stays (AC-07-1, AC-07-2)
  await page.getByRole('button', { name: 'ลบลูกค้า' }).click()
  const confirm = page.getByRole('alertdialog', { name: `ลบ ${name} แก้ ใช่ไหม` })
  await expect(confirm).toContainText('เบอร์ 2 เบอร์ และรถ 1 คัน จะถูกลบด้วย')
  await expect(confirm).toContainText('ประวัติการล้างรถไม่ถูกลบ')
  await expect(confirm.getByRole('button', { name: 'ยกเลิก' })).toBeFocused()
  await confirm.getByRole('button', { name: 'ลบลูกค้า' }).click()
  await expect(toast(page, `ลบ ${name} แก้ แล้ว`)).toBeVisible()
  await expect(page).toHaveURL(/\/customers(\?|$)/)
  await search.fill(name)
  await expect(page.getByText(`ไม่พบ “${name}”`)).toBeVisible()

  expect(appRequests.filter((u) => /000-?0002|0800000002|E2E-/.test(u)), 'search text sent to the app server').toEqual([])
  expect(problems, 'console errors').toEqual([])
})

test('a full plate of another customer moves only when asked (AC-08-1, AC-08-2)', async ({ page }, info) => {
  const { prefix, name, plate1 } = testData(info)
  await removeLeftovers(prefix)
  await signIn(page, '/customers')

  async function add(customerName: string, plate: string) {
    await page.getByRole('button', { name: 'เพิ่มลูกค้า' }).first().click()
    const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
    await form.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(customerName)
    await form.getByRole('textbox', { name: 'ทะเบียนรถ' }).fill(plate)
    return form
  }

  await (await add(`${name} B`, plate1)).getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expectShown(page, info, `${name} B`)
  await page.goto('/customers')

  // The same plate typed differently, with a province (M012 plate_core)
  const form = await add(`${name} A`, `${plate1.replace(' ', '-')} ชร.`)
  await expect(form.getByText(`ทะเบียนนี้อยู่กับ ${name} B`)).toBeVisible()
  await form.getByRole('button', { name: 'ย้ายรถมาที่ลูกค้านี้' }).click()
  await expect(form.getByText(`จะย้ายรถคันนี้จาก ${name} B`)).toBeVisible()
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expectShown(page, info, `${name} A`)

  // B no longer has it
  await page.goto('/customers')
  await page.getByRole('searchbox').fill(`${name} B`)
  await nameIn(page, info, `${name} B`).click()
  await expect(shownOf(page, info, `${name} B`).getByText('ยังไม่มีรถ').first()).toBeVisible()

  // B has no number either: "เพิ่มเบอร์" opens the edit form, ready to type the number
  await page.getByRole('button', { name: 'เพิ่มเบอร์' }).click()
  const edit = page.getByRole('dialog', { name: 'แก้ไขลูกค้า' })
  await expect(edit.getByRole('textbox', { name: 'เบอร์โทร', exact: true })).toBeFocused()
  await page.keyboard.type('080-000-0003')
  await edit.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expect(shownOf(page, info, `${name} B`).getByRole('link', { name: `โทร 080-000-0003 ${name} B` })).toHaveAttribute('href', 'tel:0800000003')
  await removeLeftovers(prefix)
})

test('one customer after another with the keyboard, beside the names', async ({ page }, info) => {
  test.skip(isPhone(info), 'wide layout only')
  const { prefix, name } = testData(info)
  await removeLeftovers(prefix)
  const { url, serviceKey } = localSupabase()
  const insert = await fetch(`${url}/rest/v1/customers`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['ก', 'ข', 'ค'].map((x) => ({ name: `${name} ${x}` }))),
  })
  expect(insert.ok, 'add test customers').toBe(true)

  await signIn(page, '/customers')
  await page.getByRole('searchbox').fill(name)
  await nameIn(page, info, `${name} ก`).click()
  await nameIn(page, info, `${name} ก`).focus() // Safari leaves the focus where it was after a click
  await page.keyboard.press('ArrowDown')
  await expect(nameIn(page, info, `${name} ข`)).toBeFocused()
  await expect(shownOf(page, info, `${name} ข`)).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(shownOf(page, info, `${name} ค`)).toBeVisible()
  // Enter goes on in the card, Escape comes back to the name
  await page.keyboard.press('Enter')
  await expect(shownOf(page, info, `${name} ค`)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(nameIn(page, info, `${name} ค`)).toBeFocused()
  // The one shown is in the address, and stands there again after a reload
  await expect(page).toHaveURL(/who=/)
  await page.reload()
  await expect(shownOf(page, info, `${name} ค`)).toBeVisible()

  // Deleting one goes on with the next name
  await page.getByRole('button', { name: 'ลบลูกค้า' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'ลบลูกค้า' }).click()
  await expect(toast(page, `ลบ ${name} ค แล้ว`)).toBeVisible()
  await expect(nameIn(page, info, `${name} ค`)).toHaveCount(0)
  await expect(page.getByRole('region', { name: new RegExp(`^${name} [กข]$`) })).toBeVisible()
  await removeLeftovers(prefix)
})

test('/add names the customer of a plate; the debts card calls them (US-11, US-10)', async ({ page }, info) => {
  const { prefix, name, n } = testData(info)
  const plate = `${info.project.name === 'phone' ? 'ฮซ' : 'ฮฌ'} ${n}`
  await removeLeftovers(prefix)
  await removeRecords(plate.replace(' ', ''))
  await signIn(page, '/customers')

  // A customer with a number and a car
  await page.getByRole('button', { name: 'เพิ่มลูกค้า' }).first().click()
  const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
  await form.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(name)
  await form.getByRole('textbox', { name: 'เบอร์โทร', exact: true }).fill('080-000-0001')
  await form.getByRole('textbox', { name: 'ทะเบียนรถ' }).fill(plate)
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expectShown(page, info, name)

  // /add: the plate (typed another way) names the customer; nothing is filled until asked
  await page.goto('/add')
  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate.replace(' ', '-'))
  const use = page.getByRole('button', { name: `ใช้ชื่อ ${name}` })
  await expect(use).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue('')
  await use.click()
  await expect(page.getByRole('combobox', { name: 'ลูกค้า' })).toHaveValue(name)
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('150')
  await page.getByRole('radio', { name: 'ค้างชำระ' }).click()
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expectSaved(page)

  // /debts: the card calls the customer's main number
  await page.goto('/debts')
  const card = page.getByRole('article', { name })
  // On desktop the buttons stand beside the names, for the chosen customer
  await card.getByRole('button', { name, exact: true }).click()
  await expect(card.getByRole('link', { name: `โทร 080-000-0001 ${name}` })).toHaveAttribute('href', 'tel:0800000001')
  await expectAccessible(page, info, 'debts with call buttons')

  // Saved without the dash (QA DEF-04)
  await removeRecords(plate.replace(' ', ''))
  await removeLeftovers(prefix)
})

test('"เพิ่มเป็นลูกค้าใหม่" after saving a job keeps the name and plate (US-13)', async ({ page }, info) => {
  const { prefix, name, n } = testData(info)
  const plate = `${info.project.name === 'phone' ? 'ฮญ' : 'ฮฐ'} ${n}`
  // Records keep plates without spaces (QA DEF-04)
  const saved = plate.replace(' ', '')
  await removeLeftovers(prefix)
  await removeRecords(saved)
  await signIn(page, '/add')

  await page.getByLabel(/^ป้ายทะเบียน/).fill(plate)
  await page.getByRole('radio', { name: 'รถเก๋ง' }).click()
  await page.getByLabel('ราคา', { exact: true }).fill('120')
  await page.getByRole('combobox', { name: 'ลูกค้า' }).fill(name)
  await page.getByRole('button', { name: 'บันทึกแล้วทำต่อ' }).click()
  const toast = page.getByRole('status').filter({ hasText: `บันทึก ${plate} ฿120 แล้ว` })
  await toast.getByRole('button', { name: 'เพิ่มเป็นลูกค้าใหม่' }).click()

  const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
  await expect(form.getByRole('textbox', { name: /ชื่อลูกค้า/ })).toHaveValue(name)
  await expect(form.getByRole('textbox', { name: 'ทะเบียนรถ' })).toHaveValue(saved)
  await form.getByRole('textbox', { name: 'เบอร์โทร', exact: true }).fill('080-000-0002')
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
  await expect(page.getByRole('status').filter({ hasText: `เพิ่มลูกค้า ${name} แล้ว` })).toBeVisible()
  await expect(form).toHaveCount(0)
  await expect(page).toHaveURL(/\/add/)

  await removeRecords(saved)
  await removeLeftovers(prefix)
})

test('the customer page sums up the jobs of their cars; a job opens for editing (US-12)', async ({ page }, info) => {
  const { prefix, name, n } = testData(info)
  const plate = `${info.project.name === 'phone' ? 'ฮฒ' : 'ฮณ'} ${n}`
  await removeLeftovers(prefix)
  await removeRecords(plate)
  await removeRecords(n)

  // Two jobs: the full plate typed another way (sure), and the numbers only (may be another car)
  const { url, serviceKey } = localSupabase()
  const insert = await fetch(`${url}/rest/v1/records`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([
      { type: 'wash', plate: plate.replace(' ', '-'), price: 100, payment_status: 'paid', job_status: 'done', customer_name: '' },
      { type: 'polish', plate: n, price: 200, payment_status: 'unpaid', job_status: 'done', customer_name: '' },
    ]),
  })
  expect(insert.ok, 'add test jobs').toBe(true)

  await signIn(page, '/customers')
  await page.getByRole('button', { name: 'เพิ่มลูกค้า' }).first().click()
  const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
  await form.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(name)
  await form.getByRole('textbox', { name: 'ทะเบียนรถ' }).fill(plate)
  await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()

  const history = page.getByRole('region', { name: 'ประวัติการมาใช้บริการ' })
  await expect(history).toContainText('2 ครั้ง')
  await expect(history).toContainText('฿300')
  await expect(history).toContainText('ค้างชำระ 1 คัน฿200')
  await expect(history).toContainText('รวม 1 รายการที่ทะเบียนตรงแค่ตัวเลข')
  await expectAccessible(page, info, 'customer page with history')

  await history.getByRole('button', { name: new RegExp(`^${n}`) }).click()
  const edit = page.getByRole('dialog', { name: /^แก้ไขรายรับ/ })
  await expect(edit).toBeVisible()
  await edit.getByRole('button', { name: 'ปิด' }).click()
  await expect(edit).toHaveCount(0)

  await removeRecords(plate.replace(' ', '-'))
  await removeRecords(n)
  await removeLeftovers(prefix)
})
