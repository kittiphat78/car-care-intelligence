import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '@/lib/color-contrast'

// Every pair of colours used on screen, checked against the real tokens.css. The app is read
// in a yard, in the sun: main text and figures keep 7:1, all other text 4.5:1, and shapes that
// carry meaning (field edges, focus rings, cars) 3:1. In both themes.

const css = readFileSync(path.resolve(__dirname, '../tokens.css'), 'utf8')

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`block not found: ${selector}`)
  const end = css.indexOf('\n}', start)
  const vars: Record<string, string> = {}
  for (const m of css.slice(start, end).matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
  return vars
}

const light = block('@theme static')
const dark = block('[data-theme="dark"]')

function colour(theme: Record<string, string>, name: string): string {
  const value = theme[`--color-${name}`]
  if (value === undefined) throw new Error(`token not defined: --color-${name}`)
  return value
}

type Pair = readonly [foreground: string, background: string]

const MAIN: readonly Pair[] = [
  ['text', 'bg'], ['text', 'page'], ['text', 'surface'], ['text', 'surface-2'], ['text', 'track'], ['text', 'side'],
  ['text', 'danger-subtle'], ['text', 'warning-subtle'],
  ['text-inverse', 'surface-inverse'], ['on-thumb', 'thumb'],
  ['income', 'surface'], ['expense', 'surface'], ['unpaid', 'surface'], ['unpaid', 'bg'],
  ['on-action-primary', 'action-primary'], ['on-action-primary', 'action-primary-hover'],
  ['on-action-primary', 'success'], ['on-action-primary', 'danger'],
  ['text-link', 'bg'], ['text-link', 'page'], ['text-link', 'surface'], ['text-link', 'side'], ['text-link', 'action-primary-subtle'],
  ['danger-text', 'bg'], ['danger-text', 'surface'],
  ['warning-text', 'warning-subtle'], ['success-text', 'success-subtle'], ['info-text', 'info-subtle'],
  ['job-wash', 'job-wash-subtle'], ['job-polish', 'job-polish-subtle'], ['job-wash', 'surface'], ['job-polish', 'surface'],
  ['on-notice', 'notice'], ['on-env-banner', 'env-banner'],
  // The shop
  ['on-wall', 'wall'], ['on-wall', 'wall-deep'], ['on-wall-2', 'wall'], ['on-wall-2', 'wall-deep'],
  ['on-wall', 'shop-roof'], ['on-wall', 'shop-field'], ['on-wall-2', 'shop-field'],
  ['on-sign', 'sign'], ['on-sign-2', 'sign'],
  ['on-floor', 'floor'], ['on-floor-2', 'floor'], ['on-floor', 'floor-shade'], ['on-floor', 'road'],
  ['on-plate', 'plate'], ['on-cream', 'cream'],
  // ภาพรวม from 700px: words against the sky and the houses, and the sign by the road
  ['text', 'air'], ['text', 'far-1'], ['text', 'far-2'], ['on-post', 'post'],
  // Income of the month on phones
  ['text', 'month'],
  // ประวัติ: a day of the calendar, the row whose details stand beside the table, what is owed on the wall
  ['text', 'heat-1'], ['text', 'heat-2'], ['text', 'heat-3'], ['text', 'action-primary-subtle'], ['on-wall-due', 'wall'],
]

const OTHER: readonly Pair[] = [
  ['text-secondary', 'bg'], ['text-secondary', 'page'], ['text-secondary', 'surface'], ['text-secondary', 'surface-2'], ['text-secondary', 'side'], ['text-secondary', 'danger-subtle'],
  ['text-tertiary', 'bg'], ['text-tertiary', 'page'], ['text-tertiary', 'surface'], ['text-tertiary', 'surface-2'],
  ['on-track', 'track'],
  ['unpaid', 'page'], ['unpaid', 'surface-2'], ['danger-text', 'page'], ['danger-text', 'danger-subtle'],
  ['on-count', 'count'],
  ['text-secondary', 'month'], ['on-month-2', 'month'],
  // บันทึก: what is known about the car and what is wrong, on the wall (phones) and on the road
  ['on-wall-danger', 'wall'], ['on-wall-danger', 'wall-deep'], ['on-floor-2', 'road'], ['danger-text', 'road'],
  // The example in an empty plate
  ['text-tertiary', 'plate'],
  // The amount of a day in the calendar, and the quiet words of a chosen row
  ['text-secondary', 'heat-1'], ['text-secondary', 'heat-2'], ['text-secondary', 'action-primary-subtle'], ['unpaid', 'action-primary-subtle'],
]

const SHAPES: readonly Pair[] = [
  ['focus-ring', 'bg'], ['focus-ring', 'page'], ['focus-ring', 'surface'], ['focus-ring', 'side'], ['focus-ring', 'floor'], ['focus-ring', 'road'], ['focus-ring', 'sign'], ['on-wall', 'wall'],
  ['border-strong', 'bg'], ['border-strong', 'page'], ['border-strong', 'surface'],
  ['wall-line', 'wall'],
  ['car', 'floor'], ['car-due', 'floor'], ['car', 'road'], ['car-due', 'road'],
  // Today's bar and the edge of the expense bar
  ['action-primary', 'surface'], ['action-primary', 'month'], ['text-secondary', 'month'],
]

describe('design tokens', () => {
  it('writes every colour as its final value, never through another variable', () => {
    // A var() chain resolves to nothing if any link is missing
    for (const theme of [light, dark]) {
      for (const [name, value] of Object.entries(theme)) {
        if (name.startsWith('--color-')) expect(value, name).not.toContain('var(')
      }
    }
  })

  // text-<name> means the colour as soon as one has that name: the size is lost, and the letters
  // take the colour of the plate they are typed on
  it('gives no text size the name of a colour', () => {
    const sizes = Object.keys(light).filter((k) => /^--text-[a-z-]+$/.test(k) && !k.includes('--', 2)).map((k) => k.slice('--text-'.length))
    expect(sizes.length).toBeGreaterThanOrEqual(12)
    expect(sizes.filter((name) => light[`--color-${name}`] !== undefined)).toEqual([])
  })

  it('defines every colour in both themes', () => {
    const names = (theme: Record<string, string>) => Object.keys(theme).filter((k) => k.startsWith('--color-')).sort()
    expect(names(light).length).toBeGreaterThanOrEqual(80)
    expect(names(dark)).toEqual(names(light))
  })

  for (const [themeName, theme] of [['light', light], ['dark', dark]] as const) {
    for (const [what, pairs, min] of [['main text and figures', MAIN, 7], ['other text', OTHER, 4.5], ['shapes', SHAPES, 3]] as const) {
      it.each(pairs)(`${themeName}, ${what}: %s on %s meets ${min}:1`, (fg, bg) => {
        expect(contrastRatio(colour(theme, fg), colour(theme, bg))).toBeGreaterThanOrEqual(min)
      })
    }
  }

  // The owner's rule: no violet, blue or navy anywhere, in any part of the app
  it('has no violet, blue or navy', () => {
    for (const theme of [light, dark]) {
      for (const [name, value] of Object.entries(theme)) {
        const hex = name.startsWith('--color-') && /^#([0-9A-F]{6})$/i.exec(value)
        if (!hex) continue
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16))
        expect(b - Math.max(r, g), `${name} ${value}`).toBeLessThanOrEqual(8)
      }
    }
  })
})
