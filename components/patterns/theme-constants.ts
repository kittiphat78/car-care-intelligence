// Plain constants (no 'use client') so the server root layout can read them too
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'car-care-theme'
/** Light unless the person switched to dark on this device */
export const DEFAULT_THEME: Theme = 'light'
// The shop's wall, which every page starts with: equal to --color-wall of each theme
// (app/styles/tokens.css), so the phone's status bar and the page read as one piece
export const THEME_COLOR: Record<Theme, string> = { light: '#14402F', dark: '#123626' }
