import { fetchJSON } from './http.js'

const CLIMATE_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'

function shiftDate(iso, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) throw new Error('data inválida')
  const date = new Date(String(iso) + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function finiteNumber(value) {
  if (value === undefined || value === null) return null
  if (typeof value === 'string' && value.trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function validNumbers(values) {
  return values.map(finiteNumber).filter((value) => value !== null)
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0)
}

export async function fetchClimateAnomaly(lat, lon, date) {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      start_date: shiftDate(date, -30),
      end_date: shiftDate(date, -1),
      daily: 'temperature_2m_max,precipitation_sum',
      timezone: 'auto'
    })
    const data = await fetchJSON(CLIMATE_ARCHIVE_URL + '?' + params.toString(), { timeoutMs: 13000 })
    const daily = data && data.daily
    if (!daily || !Array.isArray(daily.temperature_2m_max) || !Array.isArray(daily.precipitation_sum)) {
      throw new Error('resposta do arquivo climático incompleta')
    }
    const temps = validNumbers(daily.temperature_2m_max)
    const rain = validNumbers(daily.precipitation_sum)
    const hasPrecip = daily.precipitation_sum.length > 0 && rain.length > 0
    const meanTemp = temps.length ? sum(temps) / temps.length : null
    const lastTemp = finiteNumber(daily.temperature_2m_max[daily.temperature_2m_max.length - 1])
    return {
      tempAnomaly: meanTemp === null || !Number.isFinite(lastTemp) ? null : lastTemp - meanTemp,
      accumulatedPrecip: hasPrecip ? sum(rain) : null,
      dryDays: hasPrecip ? rain.filter((value) => value < 1).length : null,
      meanTemp: meanTemp,
      fetchedAt: Date.now()
    }
  } catch (error) {
    throw new Error('falha ao consultar arquivo climático: ' + error.message)
  }
}
