import { expect, test } from '@playwright/test'
import { localSupabase } from './global-setup'
import { animationsDone, expectAccessible, openHistoryRow, openOtherFields, signIn, uniquePlate } from './helpers'

// Step 08 · Responsive layout, accessibility in both themes, keyboard-only use.

const PAGES = ['/', '/add', '/add?type=expense', '/debts', '/history', '/history?export=1', '/customers', '/customers?new=1', '/more']

// WCAG 1.4.10 Reflow: 320 CSS px (Step 09 A-02 found a button running off at 320)
test('no page is wider than the narrowest phone (320 px)', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone layout only')
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page)
  for (const path of PAGES) {
    await page.goto(path)
    // Wait for the page itself, not for the network to go quiet: the dashboard asks an
    // outside weather service that can be slow, which made networkidle flaky
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => {
      const width = window.innerWidth
      // Anything inside the page (not the off-screen skip link) reaching past the edge. The lines
      // of a drawing may: the drawing cuts them off at its own edge, and that edge is checked
      const wide = [...document.querySelectorAll('main *, nav *, dialog[open] *')]
        .filter((el) => !el.parentElement?.closest('svg'))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.right > width + 1)
      return { scroll: document.documentElement.scrollWidth - width, wide: wide.length }
    })
    expect(overflow, path).toEqual({ scroll: 0, wide: 0 })
  }
})

// WCAG 1.4.4 Resize text: with the phone's text at 200% the bottom bar used to stay 64px
// tall and cut every label off; on a folded phone (280 px) the labels ran into each other
test('the bottom bar keeps its labels with large text and on a 280 px fold', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone layout only')
  await signIn(page)
  const labels = () =>
    page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="เมนูหลัก"].bottom-0')!.getBoundingClientRect()
      const spans = [...document.querySelectorAll('nav[aria-label="เมนูหลัก"].bottom-0 a > span:not([aria-hidden]):not(.absolute)')].filter((s) => s.textContent?.trim())
      const boxes = spans.map((s) => s.getBoundingClientRect())
      return {
        // every label fully inside the bar and not clamped
        cut: spans.filter((s, i) => s.scrollHeight > s.clientHeight + 1 || boxes[i].bottom > nav.bottom + 1 || boxes[i].top < nav.top - 1).map((s) => s.textContent),
        // no two labels touching
        touching: boxes.slice(1).filter((b, i) => b.left < boxes[i].right + 2).length,
        // the page leaves room for the bar (content never hidden under it)
        room: parseFloat(getComputedStyle(document.querySelector('main')!).paddingBottom) >= nav.height,
      }
    })

  await page.setViewportSize({ width: 280, height: 653 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await labels(), '280 px').toEqual({ cut: [], touching: 0, room: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await page.waitForTimeout(300) // the bar measures itself after it grew
  expect(await labels(), 'text 200%').toEqual({ cut: [], touching: 0, room: true })
})

test('the record form keeps its room on a phone on its side and with large text', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone layout only')
  await signIn(page)
  const nav = page.locator('[data-bottom-nav]')
  const bar = () =>
    page.evaluate(() => {
      const r = document.querySelector('[data-action-bar]')!.getBoundingClientRect()
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), vh: innerHeight }
    })

  // The nav steps aside on /add at every size; on its side the save bar is one slim row at the bottom
  for (const size of [{ width: 667, height: 375 }, { width: 932, height: 430 }]) {
    await page.setViewportSize(size)
    await page.goto('/add')
    await expect(page.getByRole('button', { name: 'บันทึก', exact: true })).toBeEnabled()
    await expect(nav).toBeHidden()
    const b = await bar()
    expect(b.bottom, `${size.width}: bar at the bottom edge`).toBe(b.vh)
    expect(b.height, `${size.width}: slim bar`).toBeLessThanOrEqual(72)
  }
  // The nav is back on every other page
  await page.goto('/')
  await expect(nav).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/add')
  await expect(page.getByRole('button', { name: 'บันทึก', exact: true })).toBeEnabled()
  await expect(nav).toBeHidden()
  const tall = await bar()
  expect(tall.bottom, 'bar at the bottom edge').toBe(tall.vh)

  // 320 px: the date quick picks stay together on one line
  await page.setViewportSize({ width: 320, height: 640 })
  const top = (name: RegExp) => page.getByRole('button', { name }).evaluate((el) => Math.round(el.getBoundingClientRect().top))
  expect(await top(/^เมื่อวาน$/)).toBe(await top(/^วันนี้/))

  // Large text on the dashboard: the header buttons wrap instead of widening the page
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways scroll').toBeLessThanOrEqual(0)
})

test('plates and customer names are never cut in lists', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phone layout only')
  await signIn(page)
  // Plates and customer names of the rows, debt card names and customer card names: fully shown
  const cut = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main .plate-frame, main [data-who], main article h2, main li button .font-semibold, main li .text-subheading')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1 || getComputedStyle(el).textOverflow === 'ellipsis')
        .map((el) => el.textContent),
    )
  for (const path of ['/', '/history', '/debts', '/customers']) {
    await page.setViewportSize({ width: 280, height: 653 })
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await cut(), `${path} at 280 px`).toEqual([])
    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    expect(await cut(), `${path} with text 200%`).toEqual([])
  }
})

test('tables fit iPad Pro portrait and small laptops, and scroll with large text', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'wide layout only')
  await signIn(page)
  // Seed records ("ทดสอบ …") over the whole year, so the list is never empty
  const history = `/history?m=0&q=${encodeURIComponent('ทดสอบ')}`
  const rows = page.locator('main table').getByRole('button', { name: /ดูรายละเอียด/ })
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

  // Tablet held upright: lines, with their details beside them
  await page.setViewportSize({ width: 800, height: 1180 })
  await page.goto(history)
  await expect(page.getByRole('button', { name: /แตะเพื่อดูรายละเอียด/ }).first()).toBeVisible()
  await expect(page.locator('main table')).toHaveCount(0)
  expect(await sideways(), 'no sideways scroll at 800').toBeLessThanOrEqual(0)

  // From 1000 a table, all of it inside its card beside the calendar: the page itself is as
  // tall as the window
  for (const [width, height] of [[1024, 1366], [1180, 800], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    await expect(rows.first()).toBeVisible()
    const cut = await page.evaluate(() => {
      const card = document.querySelector('main table')!.parentElement!
      return { sideways: card.scrollWidth - card.clientWidth, down: document.documentElement.scrollHeight - innerHeight }
    })
    expect(cut.sideways, `the table fits its card at ${width}`).toBeLessThanOrEqual(0)
    expect(cut.down, `the page fits the window at ${width}`).toBeLessThanOrEqual(0)
    expect(await sideways(), `no sideways scroll at ${width}`).toBeLessThanOrEqual(0)
  }

  // Text 200%: the table scrolls sideways inside its card (it was cut off), the page does not
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  const card = await page.evaluate(() => {
    const el = document.querySelector('main table')!.parentElement!
    return { scrolls: el.scrollWidth > el.clientWidth, overflow: getComputedStyle(el).overflowX }
  })
  expect(card).toEqual({ scrolls: true, overflow: 'auto' })
  expect(await sideways(), 'no page scroll with text 200%').toBeLessThanOrEqual(0)
  await page.evaluate(() => (document.documentElement.style.fontSize = ''))

  // Customers in the list are 44 px targets (they were 21 px), the whole row of them. The CI seed has no
  // customers, so add one and remove it afterwards (service key, local only)
  const who = `ทดสอบ E2E-T ${`${Date.now() % 10000}`.padStart(4, '0')}`
  try {
    await page.goto('/customers')
    await page.getByRole('button', { name: 'เพิ่มลูกค้า' }).first().click()
    const form = page.getByRole('dialog', { name: 'เพิ่มลูกค้า' })
    await form.getByRole('textbox', { name: /ชื่อลูกค้า/ }).fill(who)
    await form.getByRole('button', { name: 'บันทึกลูกค้า' }).click()
    await expect(page.getByRole('heading', { level: 2, name: who })).toBeVisible()
    await page.goto('/customers')
    const name = page.getByRole('button', { name: who, exact: true })
    const row = page.getByRole('list', { name: 'รายชื่อลูกค้า' }).getByRole('listitem').filter({ has: name })
    await expect(row).toBeVisible()
    const { height } = (await row.boundingBox())!
    expect(height).toBeGreaterThanOrEqual(44)
    await row.click({ position: { x: 3, y: height / 2 } })
    await expect(name).toHaveAttribute('aria-pressed', 'true')
  } finally {
    const { url, serviceKey } = localSupabase()
    await fetch(`${url}/rest/v1/customers?name=like.${encodeURIComponent('ทดสอบ E2E-T*')}`, {
      method: 'DELETE',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    })
  }

  // The two months of the export share a line, and with large text take one each (not cut short)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/history?export=1')
  const from = page.getByLabel('ตั้งแต่', { exact: true })
  const to = page.getByLabel('ถึง', { exact: true })
  await expect(to).toBeVisible()
  await animationsDone(page) // the dialog fades in
  expect((await to.boundingBox())!.y).toBe((await from.boundingBox())!.y)
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  const m = (await from.boundingBox())!
  expect((await to.boundingBox())!.y).toBeGreaterThanOrEqual(m.y + m.height)
})

// Light is the default, which every other check here runs in
test('pages are accessible in the dark theme too', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('car-care-theme', 'dark'))
  await signIn(page)
  for (const path of ['/', '/add', '/debts', '/history', '/customers']) {
    await page.goto(path)
    // Wait for the page itself, not for the network to go quiet: the dashboard asks an
    // outside weather service that can be slow, which made networkidle flaky
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page, info, `dark ${path}`)
  }
})

test('the edit and export dialogs are accessible', async ({ page }, info) => {
  await signIn(page)
  await page.goto('/history?export=1')
  await expect(page.getByRole('dialog', { name: 'ส่งออก Excel' })).toBeVisible()
  await expectAccessible(page, info, 'export dialog')
  // A seed record ("ทดสอบ …"): tests running alongside never delete those
  await page.goto(`/history?m=0&q=${encodeURIComponent('ทดสอบ')}`)
  const edit = await openHistoryRow(page, /ทดสอบ/)
  await expectAccessible(page, info, 'edit a record')
  await openOtherFields(edit)
  await expectAccessible(page, info, 'edit a record, every field')
  await edit.getByRole('button', { name: 'ลบ', exact: true }).click()
  await expectAccessible(page, info, 'before a delete')
})

test('a car can be recorded with the keyboard only (AC-34-2)', async ({ page }, info) => {
  const plate = uniquePlate(info, 'K')
  await signIn(page)
  await page.goto('/add')
  // Start from the plate field the way the skip link / Tab order would reach it. Shown first:
  // for a moment the streamed page waits in a hidden box, where keys go nowhere
  await expect(page.getByLabel(/^ป้ายทะเบียน/)).toBeVisible()
  await page.getByLabel(/^ป้ายทะเบียน/).focus()
  await page.keyboard.type(plate)
  await page.keyboard.press('Tab') // the job (ล้างรถ is chosen already)
  await page.keyboard.press('Tab') // car type group (first option)
  await page.keyboard.press('Space') // รถเก๋ง
  await expect(page.getByRole('radio', { name: 'รถเก๋ง' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Tab') // price
  await page.keyboard.type('120')
  await page.keyboard.press('Enter') // moves on, does not save (no accidental saves)
  await expect(page).toHaveURL(/\/add/)
  await expect(page.getByLabel(/^ป้ายทะเบียน/)).toHaveValue(plate)
  // Tab along to the save button and press it with the keyboard
  for (let i = 0; i < 20 && !(await page.getByRole('button', { name: 'บันทึก', exact: true }).evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('status').filter({ hasText: `บันทึก ${plate} ฿120 แล้ว` })).toBeVisible()
})

test('the skip link moves focus to the main content', async ({ page, browserName }) => {
  // Safari moves Tab between form fields only unless the user turns on "Press Tab to
  // highlight each item"; WebKit here does the same, and iPhones have no Tab key
  test.skip(browserName === 'webkit', 'Safari does not Tab to links by default')
  await signIn(page)
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'ข้ามไปเนื้อหา' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#main$/)
})
