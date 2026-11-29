import { numeric } from '../lib/format.js'
import { fetchJSON } from './http.js'

const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality'

function nullableNumeric(value) {
  return numeric(value === undefined || value === null ? undefined : value, null)
}

export async function fetchAirQuality(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'pm2_5,pm10,us_aqi',
    timezone: 'auto'
  })
  try {
    const data = await fetchJSON(AIR_QUALITY_URL + '?' + params.toString(), { timeoutMs: 13000 })
    if (!data || !data.current || typeof data.current.time !== 'string') {
      throw new Error('resposta de qualidade do ar incompleta')
    }
    const current = data.current
    return {
      time: current.time,
      pm25: nullableNumeric(current.pm2_5),
      pm10: nullableNumeric(current.pm10),
      usAqi: nullableNumeric(current.us_aqi),
      source: 'Open-Meteo Air Quality',
      fetchedAt: Date.now()
    }
  } catch (error) {
    throw new Error('falha ao consultar qualidade do ar: ' + error.message)
  }
}
