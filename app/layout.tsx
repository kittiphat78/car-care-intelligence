import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Thai_Looped } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/patterns/Providers'
import { DEFAULT_THEME, THEME_COLOR, THEME_STORAGE_KEY } from '@/components/patterns/theme-constants'
import { countScript } from '@/components/ui/count-start'
import { revealAtOnceScript } from '@/lib/reveal-at-once'

// A Thai face with loops, easy to read in the sun. Only the weights the design uses: 400 for
// text, 600 for headings and amounts. Together 63 KB, about the same as the font before (56 KB).
// The PDF bill has its own copy of it (public/fonts, scripts/make-bill-fonts.py).
const plexThai = IBM_Plex_Sans_Thai_Looped({
  subsets: ['thai', 'latin'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-plex-thai',
})

// Bold is for car plates only, so it is fetched when the first plate is drawn, not before
const plexThaiBold = IBM_Plex_Sans_Thai_Looped({
  subsets: ['thai', 'latin'],
  weight: '700',
  display: 'swap',
  preload: false,
  variable: '--font-plex-thai-bold',
})

export const metadata: Metadata = {
  title: { default: 'ล้างขัด', template: '%s - ล้างขัด' },
  description: 'แอปจัดการร้านล้างรถ บันทึกรายรับ รายจ่าย และยอดค้างชำระ',
  robots: {
    index: false,
    follow: false,
  },
  // ── PWA Manifest ──
  manifest: '/manifest.json',
  // ── iOS Web App ──
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ล้างขัด',
  },
  // ── Icons (scripts/make-icons.mjs) ──
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-icon-180.png', sizes: '180x180', type: 'image/png' },
    ],
  },
}

// Pinch-zoom stays on (AC-32-1, ER-19). Theme colour follows the saved theme via the
// script below; this is the light default.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // The on-screen keyboard shrinks the page instead of covering it, so the save
  // buttons of a form or dialog stay above the keyboard
  interactiveWidget: 'resizes-content',
  themeColor: THEME_COLOR[DEFAULT_THEME],
}

// Applies the saved theme before the first paint, so the page never flashes the wrong one
const themeScript = `
  (function() {
    try {
      var t = localStorage.getItem('${THEME_STORAGE_KEY}') === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', t);
      var setMeta = function() {
        var m = document.querySelector('meta[name="theme-color"]');
        if (m) m.setAttribute('content', t === 'dark' ? '${THEME_COLOR.dark}' : '${THEME_COLOR.light}');
      };
      setMeta();
      document.addEventListener('DOMContentLoaded', setMeta);
    } catch(e) {}
  })();
`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${plexThai.variable} ${plexThaiBold.variable}`} data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        {/* The app has its own light and dark themes. This asks "force dark" extensions
            (Dark Reader) to leave the page alone: they rewrite the colour variables the
            new UI is built on, which left it with no colours or spacing. */}
        <meta name="darkreader-lock" />
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: revealAtOnceScript }} />
        <script dangerouslySetInnerHTML={{ __html: countScript }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-body tracking-normal text-text antialiased md:bg-page">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
