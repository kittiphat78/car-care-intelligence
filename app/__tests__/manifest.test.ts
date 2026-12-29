import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_COLOR } from '@/components/patterns/theme-constants'

// The installed app (PWA) opens on the manifest's colours before any CSS loads, and the phone
// colours its status bar with theme-color. Both must be the shop's wall, which every page
// starts with, otherwise the top of the screen flashes a different shade.
const root = join(__dirname, '..', '..')
const manifest = JSON.parse(readFileSync(join(root, 'public', 'manifest.json'), 'utf8')) as Record<string, unknown>
const tokens = readFileSync(join(root, 'app', 'styles', 'tokens.css'), 'utf8')

describe('PWA manifest colours', () => {
  it('match the green wall of the light theme and the theme-color meta', () => {
    const [light, dark] = [...tokens.matchAll(/--color-wall:\s*(#[0-9A-Fa-f]{6})/g)].map((m) => m[1])
    expect(light).toBe(THEME_COLOR.light)
    expect(dark).toBe(THEME_COLOR.dark)
    expect(manifest.theme_color).toBe(THEME_COLOR.light)
    expect(manifest.background_color).toBe(THEME_COLOR.light)
  })
})
