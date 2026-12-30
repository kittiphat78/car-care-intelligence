import type { NextConfig } from 'next'
import { version } from './package.json'
import { checkEnvironment } from './lib/env-guard'

// ADR-12: Preview/Development ห้ามชี้ฐานข้อมูล production (และ production ต้องชี้ production) ไม่งั้น build ไม่ผ่าน
const environment = checkEnvironment({
  appEnv: process.env.NEXT_PUBLIC_APP_ENV,
  vercelEnv: process.env.VERCEL_ENV,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  productionRef: process.env.PRODUCTION_SUPABASE_PROJECT_REF,
})
for (const warning of environment.warnings) console.warn(`⚠ [env-guard] ${warning}`)
if (environment.errors.length > 0) {
  throw new Error(['[env-guard] Environment misconfigured:', ...environment.errors.map(e => `  • ${e}`)].join('\n'))
}

// The Supabase project this build talks to, allowed in the CSP below. On staging and
// production it is already covered by *.supabase.co; it matters for the local Supabase
// the end-to-end tests run against (http://127.0.0.1:54321).
function supabaseOrigins(url: string | undefined): string[] {
  try {
    const origin = new URL(url ?? '').origin
    return [origin, origin.replace(/^http/, 'ws')]
  } catch {
    return []
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Pages open from the browser's copy, with no server request: one visited in the last
    // 5 minutes (dynamic), or a page of the menu loaded ahead in the last 30 (static,
    // IdlePrefetch). The figures in such a copy show for a moment only: every visit asks
    // for fresh ones, and a copy from before a save made here is not shown at all
    // (upToDate in lib/data-store.ts). Kept in memory only. Sign-in and sign-out call
    // router.refresh(), which empties it.
    staleTimes: { dynamic: 300, static: 1800 },
  },
  // แนบเลขเวอร์ชันไปกับรายงาน error (lib/observability.ts)
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_APP_ENV: environment.appEnv,
    NEXT_PUBLIC_APP_DATABASE: environment.database,
  },
  // TypeScript และ ESLint จะทำงานปกติตอน build
  async headers() {
    return [
      {
        // ใช้กับทุกๆ Route ในแอปพลิเคชัน
        source: '/(.*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            // Permissions-Policy: restrict access to sensitive browser APIs
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()'
          },
          {
            // Content-Security-Policy: defense-in-depth against XSS
            // - 'unsafe-inline' needed for theme script and styled-jsx
            // - open-meteo.com for weather/AQI APIs
            // - supabase for auth/database
            // - fonts.googleapis.com/fonts.gstatic.com for Google Fonts
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // 'unsafe-eval' only for `next dev`: React uses eval there for error stacks.
              // Production does not need it (Next CSP guide, defect-log D-05 / ER-15)
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob:",
              ["connect-src 'self' https://*.supabase.co wss://*.supabase.co", ...supabaseOrigins(process.env.NEXT_PUBLIC_SUPABASE_URL), 'https://api.open-meteo.com https://air-quality-api.open-meteo.com'].join(' '),
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; ')
          },
        ],
      },
    ]
  },
}

export default nextConfig