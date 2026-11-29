import { dateShort, weekdayShort } from './datetime.js'

export function getUpcomingHours(weather, limit) {
  if (!weather || !Array.isArray(weather.hourly)) return []
  const startKey = String((weather.current && weather.current.time) || '').slice(0, 13)
  let start = 0
  for (let i = 0; i < weather.hourly.length; i++) {
    if (String(weather.hourly[i].time).slice(0, 13) >= startKey) {
      start = i
      break
    }
  }
  return weather.hourly.slice(start, start + (limit || 72))
}

export function buildWindowSummary(weather, riskFn) {
  const hours = getUpcomingHours(weather, 72)
  if (!hours.length) {
    return {
      maxTemp: null,
      minHumidity: null,
      maxGust: null,
      maxWind: null,
      peakTime: null,
      criticalCount: 0,
      peakRisk: null
    }
  }
  let maxTemp = -Infinity
  let minHumidity = Infinity
  let maxGust = -Infinity
  let maxWind = -Infinity
  let peak = null
  let criticalCount = 0
  hours.forEach((hour) => {
    const risk = riskFn(hour)
    if (risk.level === 'critico') criticalCount += 1
    if (!peak || risk.score > peak.risk.score) peak = { hour, risk }
    if (hour.temp > maxTemp) maxTemp = hour.temp
    if (hour.humidity < minHumidity) minHumidity = hour.humidity
    if (hour.gust > maxGust) maxGust = hour.gust
    if (hour.wind > maxWind) maxWind = hour.wind
  })
  return {
    maxTemp,
    minHumidity,
    maxGust,
    maxWind,
    peakTime: peak ? peak.hour.time : null,
    criticalCount,
    peakRisk: peak ? peak.risk : null
  }
}

export function buildForecastTimeline(weather, riskFn) {
  const hours = getUpcomingHours(weather, 72)
  const out = []
  for (let i = 0; i < hours.length; i += 6) {
    const hour = hours[i]
    out.push({
      time: hour.time,
      hour: String(hour.time).slice(11, 16),
      weekday: weekdayShort(hour.time),
      dateShort: dateShort(hour.time),
      temp: hour.temp,
      humidity: hour.humidity,
      wind: hour.wind,
      gust: hour.gust,
      windDir: hour.windDir,
      risk: riskFn(hour)
    })
  }
  return out
}
