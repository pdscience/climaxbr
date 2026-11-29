import { numeric } from '../lib/format.js'
import { OPEN_METEO_URL } from '../lib/constants.js'
import { fetchJSON } from './http.js'

export const WEATHER_CODES = {
  0: 'Céu limpo', 1: 'Predomínio de sol', 2: 'Parcialmente nublado', 3: 'Nublado',
  45: 'Nevoeiro', 48: 'Nevoeiro com geada', 51: 'Garoa fraca', 53: 'Garoa',
  55: 'Garoa intensa', 56: 'Garoa congelante', 57: 'Garoa congelante intensa',
  61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte', 66: 'Chuva congelante',
  67: 'Chuva congelante forte', 71: 'Neve fraca', 73: 'Neve', 75: 'Neve forte',
  77: 'Grãos de neve', 80: 'Pancadas fracas', 81: 'Pancadas', 82: 'Pancadas fortes',
  85: 'Pancadas de neve', 86: 'Pancadas de neve fortes', 95: 'Trovoada',
  96: 'Trovoada com granizo', 99: 'Trovoada com granizo forte'
}

export function weatherDescription(code) {
  return WEATHER_CODES[Number(code)] || 'Condição não informada'
}

function nullableNumeric(value) {
  return numeric(value === undefined || value === null ? undefined : value, null)
}

export function normalizeWeather(payload) {
  if (!payload || !payload.current || !payload.hourly || !Array.isArray(payload.hourly.time)) {
    throw new Error('resposta meteorológica incompleta')
  }
  const c = payload.current
  const h = payload.hourly
  const current = {
    time: c.time,
    temp: numeric(c.temperature_2m, 0),
    apparent: numeric(c.apparent_temperature, numeric(c.temperature_2m, 0)),
    humidity: numeric(c.relative_humidity_2m, 0),
    precip: numeric(c.precipitation, 0),
    code: numeric(c.weather_code, 0),
    description: weatherDescription(c.weather_code),
    cloud: numeric(c.cloud_cover, 0),
    wind: numeric(c.wind_speed_10m, 0),
    windDir: numeric(c.wind_direction_10m, 0),
    gust: numeric(c.wind_gusts_10m, 0),
    cape: nullableNumeric(c.cape)
  }
  const hourly = h.time.map(function (time, index) {
    return {
      time: time,
      temp: numeric(h.temperature_2m[index], 0),
      humidity: numeric(h.relative_humidity_2m[index], 0),
      precip: numeric(h.precipitation[index], 0),
      probability: numeric(h.precipitation_probability ? h.precipitation_probability[index] : null, 0),
      code: numeric(h.weather_code ? h.weather_code[index] : 0, 0),
      wind: numeric(h.wind_speed_10m[index], 0),
      gust: numeric(h.wind_gusts_10m[index], 0),
      windDir: numeric(h.wind_direction_10m[index], 0),
      apparent: nullableNumeric(h.apparent_temperature ? h.apparent_temperature[index] : null),
      cape: nullableNumeric(h.cape ? h.cape[index] : null)
    }
  })
  const d = payload.daily || {}
  let daily = []
  if (Array.isArray(d.time)) {
    daily = d.time.map(function (date, index) {
      return {
        date: date,
        tempMax: nullableNumeric(d.temperature_2m_max ? d.temperature_2m_max[index] : null),
        tempMin: nullableNumeric(d.temperature_2m_min ? d.temperature_2m_min[index] : null),
        humidityMin: nullableNumeric(d.relative_humidity_2m_min ? d.relative_humidity_2m_min[index] : null),
        windMax: nullableNumeric(d.wind_speed_10m_max ? d.wind_speed_10m_max[index] : null),
        gustMax: nullableNumeric(d.wind_gusts_10m_max ? d.wind_gusts_10m_max[index] : null),
        precipSum: nullableNumeric(d.precipitation_sum ? d.precipitation_sum[index] : null),
        windDir: nullableNumeric(d.wind_direction_10m_dominant ? d.wind_direction_10m_dominant[index] : null),
        uvMax: nullableNumeric(d.uv_index_max ? d.uv_index_max[index] : null)
      }
    })
  }
  return {
    source: 'Open-Meteo',
    simulated: false,
    timezone: payload.timezone || 'America/Campo_Grande',
    utcOffsetSeconds: numeric(payload.utc_offset_seconds, 0),
    elevation: numeric(payload.elevation, null),
    fetchedAt: Date.now(),
    current: current,
    hourly: hourly,
    daily: daily
  }
}

export async function fetchOpenMeteo(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cape',
    hourly: 'temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cape,apparent_temperature',
    daily: 'temperature_2m_max,temperature_2m_min,relative_humidity_2m_min,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum,wind_direction_10m_dominant,uv_index_max',
    timezone: 'auto',
    forecast_days: '4',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm'
  })
  const data = await fetchJSON(OPEN_METEO_URL + '?' + params.toString(), { timeoutMs: 13000 })
  return normalizeWeather(data)
}
