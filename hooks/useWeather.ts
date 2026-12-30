import { useState, useEffect, useCallback, useRef } from 'react'
import { bangkokParts } from '@/lib/time/bangkok'

/** The drawing for the sky now (names of components/ui/Icon) */
export type SkyIcon = 'sun' | 'moon' | 'cloud' | 'rain'
type WeatherGroup = 'clear' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'heavyrain' | 'snow' | 'storm'

export interface WeatherData {
  /** Missing in a copy this tab kept before the icons were drawn */
  sky?: SkyIcon
  condition: string
  temp: number
  feelsLike: number
  humidity: number
  windSpeed: number
  prob: number
  aqi: number
  aqiStatus: { label: string }
  message: string
  lastUpdated: string  // เวลาอัปเดตล่าสุด
}

// ── WMO Weather Code Mapping ──
// อ้างอิง: https://open-meteo.com/en/docs#weathervariables
function mapWeatherCode(code: number, isNight: boolean): { condition: string; group: WeatherGroup } {
  if (code <= 0) return { condition: isNight ? 'ท้องฟ้าแจ่มใส' : 'แดดจัด', group: 'clear' }
  if (code <= 1) return { condition: isNight ? 'ฟ้าโปร่ง' : 'แดดจ้า', group: 'clear' }
  if (code <= 2) return { condition: 'มีเมฆบางส่วน', group: 'cloudy' }
  if (code <= 3) return { condition: 'เมฆเต็มท้องฟ้า', group: 'cloudy' }
  if (code <= 48) return { condition: 'หมอกลง', group: 'fog' }
  if (code <= 57) return { condition: 'ฝนปรอยๆ', group: 'drizzle' }
  if (code <= 65) return { condition: 'ฝนตก', group: 'rain' }
  if (code <= 67) return { condition: 'ฝนเย็นจัด', group: 'rain' }
  if (code <= 77) return { condition: 'หิมะ', group: 'snow' }
  if (code <= 82) return { condition: 'ฝนตกหนัก', group: 'heavyrain' }
  if (code <= 86) return { condition: 'พายุหิมะ', group: 'snow' }
  return { condition: 'พายุฝนฟ้าคะนอง', group: 'storm' }
}

function skyIcon(group: WeatherGroup, isNight: boolean): SkyIcon {
  if (group === 'clear') return isNight ? 'moon' : 'sun'
  return group === 'cloudy' || group === 'fog' || group === 'snow' ? 'cloud' : 'rain'
}

// ── สร้างข้อความแนะนำสำหรับร้านล้างรถ ──
function buildWeatherMessage(group: WeatherGroup, prob: number, probTom: number, temp: number, humidity: number): string {
  const hour = bangkokParts().hour
  if (hour >= 20 || hour < 6) {
    if (probTom > 50) return `พรุ่งนี้โอกาสฝน ${probTom}% เก็บอุปกรณ์เข้าที่ร่มไว้ก่อน`
    return `พรุ่งนี้โอกาสฝน ${probTom}%`
  }

  switch (group) {
    case 'clear':
      if (temp >= 38) return `แดดจัด ${temp}°C แนะนำลูกค้าเคลือบเงากัน UV ได้`
      if (prob > 50) return `ตอนนี้ฟ้าเปิด แต่วันนี้โอกาสฝน ${prob}% ล้างเสร็จแล้วรีบเช็ด`
      if (probTom > 50) return `วันนี้ฟ้าโปร่ง พรุ่งนี้โอกาสฝน ${probTom}%`
      return 'ฟ้าโปร่ง ลูกค้าน่าจะเยอะ เตรียมคนและน้ำยาไว้'
    case 'cloudy':
      if (prob > 50) return `ฟ้าครึ้ม โอกาสฝน ${prob}% เตรียมผ้าใบคลุมรถไว้`
      return 'ฟ้าครึ้ม ไม่ร้อน ช่างทำงานสบาย'
    case 'fog':
      return 'หมอกลง มองเห็นไม่ไกล ระวังรถเข้าออกลาน'
    case 'drizzle':
      return 'ฝนปรอยๆ ใช้เวลานี้เช็กน้ำยาและอุปกรณ์ได้'
    case 'rain':
      if (humidity > 85) return `ความชื้น ${humidity}% รถแห้งช้า ต้องเช็ดซ้ำ`
      return 'ฝนตก ให้ลูกน้องพักหรือจัดร้านก่อน'
    case 'heavyrain':
      return 'ฝนตกหนัก ระวังน้ำท่วมลาน เก็บอุปกรณ์ให้พ้นน้ำ'
    case 'storm':
      return 'พายุเข้า งดงานกลางแจ้ง ระวังฟ้าผ่า'
    default:
      return 'กำลังโหลดข้อมูลอากาศ'
  }
}

// ── ฟอร์แมตเวลาอัปเดต ──
function formatUpdateTime(date: Date): string {
  // The shop's clock, not the device's: a phone set to another zone showed 08:24 for 15:24 (QA DEF-18)
  return date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' })
}

const FETCH_INTERVAL_MS = 5 * 60 * 1000
const RETRY_DELAY_MS = 30 * 1000
const MAX_RETRIES = 3
const CACHE_KEY = 'car_care_weather_cache'
const CACHE_TTL_MS = 30 * 60 * 1000 // 30 นาที

// AQI thresholds (US EPA scale)
const AQI_HAZARDOUS     = 300
const AQI_VERY_UNHEALTHY = 200
const AQI_UNHEALTHY      = 150
const AQI_SENSITIVE       = 100
const AQI_MODERATE        = 50

interface CachedWeather {
  data: WeatherData
  timestamp: number
}

function getCachedWeather(): WeatherData | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed: CachedWeather = JSON.parse(raw)
    if (Date.now() - parsed.timestamp < CACHE_TTL_MS) {
      return parsed.data
    }
    sessionStorage.removeItem(CACHE_KEY)
  } catch (e) {
    console.warn('[useWeather] Error reading cache from sessionStorage:', e)
  }
  return null
}

function setCachedWeather(data: WeatherData) {
  if (typeof window === 'undefined') return
  try {
    const payload: CachedWeather = { data, timestamp: Date.now() }
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload))
  } catch (e) {
    console.warn('[useWeather] Error saving cache to sessionStorage:', e)
  }
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(() => getCachedWeather())
  const [isRefetching, setIsRefetching] = useState(false)
  const retryCountRef = useRef(0)
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null)

  const fetchWeather = useCallback(async function fetchWeatherFn(signal?: AbortSignal, force = false) {
    // หากไม่บังคับดึงข้อมูลใหม่ (force = false) ให้เช็ค cache ที่มีอายุน้อยกว่า 30 นาที
    if (!force) {
      const cached = getCachedWeather()
      if (cached) {
        setWeather(cached)
        setIsRefetching(false)
        return
      }
    }

    setIsRefetching(true)
    const timestamp = Date.now()
    const hour = bangkokParts().hour
    const isNight = hour >= 18 || hour < 6

    // ดึงพิกัดจาก Environment Variable (Fallback: เชียงราย 19.91, 99.84)
    const lat = process.env.NEXT_PUBLIC_WEATHER_LAT || '19.91'
    const lon = process.env.NEXT_PUBLIC_WEATHER_LON || '99.84'

    let condition = ''; let temp = 0; let feelsLike = 0;
    let humidity = 0; let windSpeed = 0; let prob = 0; let probTom = 0;
    let aqiValue = 0;
    let weatherGroup: WeatherGroup = 'cloudy';
    let aqiStatus = { label: 'รอข้อมูล' };
    let fetchSuccess = false;

    const weatherReq = fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,relative_humidity_2m,apparent_temperature,wind_speed_10m&hourly=precipitation_probability&daily=precipitation_probability_max&timezone=Asia%2FBangkok&forecast_days=2&_t=${timestamp}`,
      { cache: 'no-store', signal }
    ).then(res => {
      if (!res.ok) throw new Error('Weather API error')
      return res.json()
    })

    const aqiReq = fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=Asia%2FBangkok&_t=${timestamp}`,
      { cache: 'no-store', signal }
    ).then(res => {
      if (!res.ok) throw new Error('AQI API error')
      return res.json()
    })

    const [wResult, aqResult] = await Promise.allSettled([weatherReq, aqiReq])

    if (wResult.status === 'fulfilled') {
      const data = wResult.value
      const currentCode = data.current?.weather_code ?? 0;
      temp = Math.round(data.current?.temperature_2m ?? 30);
      feelsLike = Math.round(data.current?.apparent_temperature ?? temp);
      humidity = Math.round(data.current?.relative_humidity_2m ?? 0);
      windSpeed = Math.round(data.current?.wind_speed_10m ?? 0);
      
      const currentHour = bangkokParts().hour;
      const remainingProbsToday = data.hourly?.precipitation_probability?.slice(currentHour, 24) || [];
      prob = remainingProbsToday.length > 0 
        ? Math.max(...remainingProbsToday) 
        : (data.daily?.precipitation_probability_max?.[0] ?? 0);
        
      probTom = data.daily?.precipitation_probability_max?.[1] ?? 0;

      const mapped = mapWeatherCode(currentCode, isNight);
      condition = mapped.condition;
      weatherGroup = mapped.group;
      fetchSuccess = true;
    }

    // Air quality alone is not enough: without the forecast the temperature and the
    // chance of rain would show their defaults (0°, 0%) as if they were real (IS-4, D-10)
    if (aqResult.status === 'fulfilled') {
      const aqData = aqResult.value
      aqiValue = Math.round(aqData.current?.us_aqi ?? 0);
    }

    if (!fetchSuccess) {
      setIsRefetching(false)
      if (retryCountRef.current < MAX_RETRIES) {
        retryCountRef.current++
        retryTimerRef.current = setTimeout(() => fetchWeatherFn(signal, force), RETRY_DELAY_MS)
      }
      return
    }
    retryCountRef.current = 0

    if (aqiValue > AQI_HAZARDOUS) {
      aqiStatus = { label: 'วิกฤต' };
    } else if (aqiValue > AQI_VERY_UNHEALTHY) {
      aqiStatus = { label: 'อันตรายมาก' };
    } else if (aqiValue > AQI_UNHEALTHY) {
      aqiStatus = { label: 'อันตราย' };
    } else if (aqiValue > AQI_SENSITIVE) {
      aqiStatus = { label: 'เริ่มมีผลกระทบ' };
    } else if (aqiValue > AQI_MODERATE) {
      aqiStatus = { label: 'ปานกลาง' };
    } else if (aqiValue > 0) {
      aqiStatus = { label: 'ดี' };
    }

    let message = buildWeatherMessage(weatherGroup, prob, probTom, temp, humidity);

    if (aqiValue > AQI_VERY_UNHEALTHY) {
      message += ' ฝุ่นเกิน 200 ช่างต้องใส่หน้ากาก N95'
    } else if (aqiValue > AQI_UNHEALTHY) {
      message += ' ฝุ่นเกิน 150 ใส่หน้ากากด้วย'
    }

    const weatherData: WeatherData = {
      sky: skyIcon(weatherGroup, isNight),
      condition, temp, feelsLike, humidity, windSpeed,
      prob, aqi: aqiValue, aqiStatus, message,
      lastUpdated: formatUpdateTime(new Date()),
    }

    setWeather(weatherData)
    setCachedWeather(weatherData)
    setIsRefetching(false)
  }, [])

  const refetch = useCallback(() => {
    return fetchWeather(undefined, true)
  }, [fetchWeather])

  useEffect(() => {
    const controller = new AbortController()

    // โหลดครั้งแรก (ดึงจาก Cache ก่อนหากมี)
    fetchWeather(controller.signal, false)

    const intervalId = setInterval(() => fetchWeather(controller.signal, false), FETCH_INTERVAL_MS)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchWeather(undefined, false)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(intervalId)
      controller.abort()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
    }
  }, [fetchWeather])

  return { data: weather, refetch, isRefetching }
}