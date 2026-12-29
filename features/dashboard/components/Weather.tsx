'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { useWeather, type SkyIcon, type WeatherData } from '@/hooks/useWeather'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { Skeleton } from '@/components/ui/Skeleton'
import { ShopFront } from '@/components/shop/ShopFront'
import { cn } from '@/lib/cn'
import { TOOL } from './tool'

// The weather decides how many cars come. A small button at the top of ภาพรวม says how warm it
// is; when rain is likely it says that instead. It opens a box with the rest.

const AREA = 'เมืองเชียงราย'
export const RAIN_ALERT_PERCENT = 40

/** The weather hook reads a browser cache on its first render; wait for the browser */
const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false)

export interface DashboardWeather {
  weather: WeatherData | null
  /** Asked at least once, and nothing came */
  failed: boolean
  refetch: () => void
  refetching: boolean
}

export function useDashboardWeather(): DashboardWeather {
  const mounted = useMounted()
  const { data, refetch, isRefetching } = useWeather()
  const [asked, setAsked] = useState(false)
  if (isRefetching && !asked) setAsked(true)
  const weather = mounted ? data : null
  return { weather, failed: !weather && asked && !isRefetching, refetch, refetching: isRefetching }
}

export function WeatherButton({ weather, failed, onOpen }: { weather: WeatherData | null; failed: boolean; onOpen: () => void }) {
  const rainy = !!weather && weather.prob > RAIN_ALERT_PERCENT
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" className={TOOL}>
      <Icon name={rainy ? 'rain' : (weather?.sky ?? 'cloud')} />
      {/* The name is the text on screen with hidden words around it, so voice control finds the
          button by its number and screen readers hear what the number is (WCAG 2.5.3).
          The number keeps its width, so nothing beside it moves when it arrives. */}
      {!weather ? (
        <span className="grid min-w-7 grid-cols-1 justify-items-start">
          <span className="sr-only">{failed ? 'โหลดข้อมูลอากาศไม่สำเร็จ' : 'กำลังโหลดข้อมูลอากาศ'}</span>
          {failed ? <span aria-hidden="true">—</span> : <Skeleton className="h-4 w-6 md:[--sk:var(--color-sk-air)]" />}
        </span>
      ) : rainy ? (
        <span className="min-w-7 text-left">
          <span className="sr-only">อากาศ {weather.temp} องศา โอกาสฝน</span> {weather.prob}%
        </span>
      ) : (
        <span className="min-w-7 text-left">
          <span className="sr-only">อากาศ</span> {weather.temp}
          <span aria-hidden="true">°</span> <span className="sr-only">องศา โอกาสฝน {weather.prob}%</span>
        </span>
      )}
    </button>
  )
}

const CLOUDS = 'M28 52a18 18 0 0 1 4-35a25 25 0 0 1 47-3a16 16 0 0 1 22 14a13 13 0 0 1-3 24zM206 44a15 15 0 0 1 3-29a21 21 0 0 1 40-2a14 14 0 0 1 19 11a11 11 0 0 1-3 20z'
const MOON = 'M64 19a20 20 0 1 0 14 31a16 16 0 0 1-14-31z'
const DROPS = Array.from({ length: 34 }, (_, i) => `M${(i * 47) % 330} ${(i * 29) % 118}l-4 12`).join('')
const AIR = 'absolute inset-0 size-full'

/** The shop under the sky as it is now */
function Sky({ sky }: { sky: SkyIcon }) {
  const wet = sky === 'rain'
  return (
    <div aria-hidden="true" className={cn('relative h-34 overflow-hidden rounded-md md:h-28 short:h-22 pc-short:h-22', wet ? 'bg-air-wet' : 'bg-air')}>
      <svg viewBox="0 0 320 128" preserveAspectRatio="xMidYMin slice" focusable="false" className={AIR}>
        {sky === 'sun' && <circle cx="58" cy="38" r="20" className="fill-sun" />}
        {sky === 'moon' && <path d={MOON} className="fill-sun" />}
        {(sky === 'cloud' || wet) && <path d={CLOUDS} className="fill-cloud" />}
      </svg>
      <ShopFront className="absolute right-5 bottom-6 h-auto w-54 md:w-44 short:w-33 pc-short:w-33" />
      {wet && (
        <svg viewBox="0 0 320 128" preserveAspectRatio="xMidYMax slice" focusable="false" className={AIR}>
          <path d={DROPS} fill="none" strokeWidth="1.5" strokeLinecap="round" className="stroke-rain" />
        </svg>
      )}
      <div className="absolute inset-x-0 bottom-0 h-6 border-t-6 border-pave bg-road" />
    </div>
  )
}

export function WeatherBox({ open, onClose, weather, failed, refetch, refetching }: DashboardWeather & { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const facts: ReadonlyArray<readonly [string, string]> = weather
    ? [
        ['รู้สึกเหมือน', `${weather.feelsLike}°`],
        ['ความชื้น', `${weather.humidity}%`],
        ['ลม', `${weather.windSpeed} กม./ชม.`],
        ['โอกาสฝนวันนี้', `${weather.prob}%`],
        ['คุณภาพอากาศ (AQI)', weather.aqi > 0 ? `${weather.aqi} ${weather.aqiStatus.label}` : weather.aqiStatus.label],
      ]
    : []
  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="modal"
      title={`อากาศ ${AREA}`}
      initialFocusRef={closeRef}
      footer={
        <>
          <Button variant="secondary" leadingIcon="refresh" onClick={refetch} isLoading={refetching} className="grow-0! basis-auto! whitespace-nowrap">
            {failed ? 'ลองอีกครั้ง' : 'อัปเดตอากาศ'}
          </Button>
          <Button ref={closeRef} onClick={onClose}>
            ปิด
          </Button>
        </>
      }
    >
      {!weather ? (
        <p role="status" className="py-4 text-body">
          {failed ? 'โหลดข้อมูลอากาศไม่สำเร็จ' : 'กำลังโหลดข้อมูลอากาศ'}
        </p>
      ) : (
        <>
          <Sky sky={weather.sky ?? 'cloud'} />
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <span className="text-display">{weather.temp}°</span> <span className="text-body-lg">{weather.condition}</span>
          </p>
          <p className="text-body">{weather.message}</p>
          <dl className="mt-3 border-t border-border text-body">
            {facts.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-6 border-b border-border py-2 md:py-1.5 short:py-1 pc-short:py-1">
                <dt className="shrink-0 text-text-secondary">{name}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <p aria-live="polite" className="mt-3 text-caption text-text-tertiary">
            อัปเดต {weather.lastUpdated} น.
          </p>
        </>
      )}
    </Dialog>
  )
}
