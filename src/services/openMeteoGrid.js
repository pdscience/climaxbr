import { OPEN_METEO_URL } from '../lib/constants.js'
import { normalizeGridResponse } from '../lib/weatherGrid.js'
import { fetchJSON } from './http.js'

export { buildGrid } from '../lib/weatherGrid.js'

export const GRID_TTL_MS = 600000

const CURRENT_FIELDS = [
  'temperature_2m', 'apparent_temperature', 'relative_humidity_2m',
  'precipitation', 'rain', 'wind_speed_10m', 'wind_direction_10m',
  'wind_gusts_10m', 'weather_code'
].join(',')

export async function fetchOpenMeteoGrid(points) {
  const list = (points || []).filter((point) =>
    point && Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lon))
  )
  if (!list.length) throw new Error('grade sem coordenadas válidas')
  const params = new URLSearchParams({
    latitude: list.map((point) => Number(point.lat).toFixed(5)).join(','),
    longitude: list.map((point) => Number(point.lon).toFixed(5)).join(','),
    current: CURRENT_FIELDS,
    timezone: 'auto',
    forecast_days: '1'
  })
  const data = await fetchJSON(OPEN_METEO_URL + '?' + params.toString(), { timeoutMs: 15000 })
  return normalizeGridResponse(data, list)
}
