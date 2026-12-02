export type WeatherCondition = 'sunny' | 'cloudy' | 'rain' | 'thunderstorm'

export interface CurrentWeather {
  condition: WeatherCondition
  weatherCode: number
  cloudCover: number
  precipitation: number
  rainIntensity: number
  isDay: boolean
}

const RAIN_CODE_INTENSITY: Record<number, number> = {
  51: 0.15, 53: 0.25, 55: 0.35, 56: 0.2, 57: 0.35,
  61: 0.3, 63: 0.55, 65: 0.85, 66: 0.35, 67: 0.8,
  80: 0.35, 81: 0.6, 82: 0.95,
  95: 0.7, 96: 0.85, 99: 1,
}

// Combines the WMO code level with measured precipitation (mm) so a light code with heavy measured rain still reads as heavy.
function computeRainIntensity(weatherCode: number, precipitationMm: number) {
  const fromCode = RAIN_CODE_INTENSITY[weatherCode] ?? 0
  const fromMm = precipitationMm > 0 ? Math.min(1, 0.15 + precipitationMm / 8) : 0
  return Math.max(fromCode, fromMm)
}

export function describeRainIntensity(intensity: number) {
  if (intensity >= 0.75) return 'forte'
  if (intensity >= 0.45) return 'moderada'
  return 'fraca'
}

interface OpenMeteoResponse {
  current?: {
    weather_code?: number
    cloud_cover?: number
    precipitation?: number
    is_day?: number
  }
}

function classifyWeather(weatherCode: number, cloudCover: number): WeatherCondition {
  if ([95, 96, 99].includes(weatherCode)) return 'thunderstorm'
  if ((weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82)) return 'rain'
  if (weatherCode === 0 || weatherCode === 1 || (weatherCode === 2 && cloudCover < 55)) return 'sunny'
  return 'cloudy'
}

export async function fetchCurrentWeather(latitude: number, longitude: number): Promise<CurrentWeather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'weather_code,cloud_cover,precipitation,is_day',
    timezone: 'auto',
  }).toString()

  const response = await fetch(url)
  if (!response.ok) throw new Error('Não foi possível consultar o clima local.')

  const result = (await response.json()) as OpenMeteoResponse
  const current = result.current
  if (!current || typeof current.weather_code !== 'number') {
    throw new Error('A resposta do serviço de clima está incompleta.')
  }

  const weatherCode = current.weather_code
  const cloudCover = current.cloud_cover ?? 0
  const precipitation = current.precipitation ?? 0
  const condition = classifyWeather(weatherCode, cloudCover)
  const rainy = condition === 'rain' || condition === 'thunderstorm'

  return {
    condition,
    weatherCode,
    cloudCover,
    precipitation,
    rainIntensity: rainy ? Math.max(0.15, computeRainIntensity(weatherCode, precipitation)) : 0,
    isDay: current.is_day === 1,
  }
}
