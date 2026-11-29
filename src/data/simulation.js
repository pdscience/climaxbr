import { addHoursISO, localISOInZone, timezoneOffsetSeconds } from '../lib/datetime.js'
import { compass16 } from '../lib/format.js'
import { destinationPoint } from '../lib/geo.js'

export function buildScenario(center, date = new Date()) {
  const timezone = center.timezone || 'America/Campo_Grande'
  const nowISO = localISOInZone(timezone, date)
  const offset = timezoneOffsetSeconds(timezone, date)
  const current = {
    time: nowISO,
    temp: 41.8,
    apparent: 48.4,
    humidity: 12,
    precip: 0,
    code: 0,
    description: 'Onda de calor extremo com ar seco e vento forte',
    cloud: 4,
    wind: 43,
    windDir: 64,
    gust: 67,
    cape: null
  }
  const hourly = []
  for (let i = 0; i < 72; i++) {
    const time = addHoursISO(nowISO, i)
    const hour = Number(time.slice(11, 13))
    const diurnal = Math.sin(((hour - 9) / 24) * Math.PI * 2)
    const slow = Math.sin((i / 14) * Math.PI)
    const temp = 40.4 + 3.1 * diurnal + 0.55 * slow
    const humidity = 11.8 - 3.2 * diurnal + 1.15 * Math.sin((i / 8) * Math.PI)
    const wind = 38 + 7.5 * Math.sin((i / 11) * Math.PI) + 4 * Math.max(0, diurnal)
    const gust = wind + 17 + 5 * Math.abs(Math.sin((i / 7) * Math.PI))
    const windDir = 62 + 15 * Math.sin((i / 16) * Math.PI)
    hourly.push({
      time,
      temp: Math.round(temp * 10) / 10,
      apparent: Math.round((temp + 6.6) * 10) / 10,
      humidity: Math.round(humidity),
      precip: 0,
      probability: 0,
      code: 0,
      wind: Math.round(wind * 10) / 10,
      gust: Math.round(gust * 10) / 10,
      windDir: Math.round(windDir),
      cape: null
    })
  }
  const groups = {}
  hourly.forEach((h) => {
    const key = h.time.slice(0, 10)
    if (!groups[key]) groups[key] = []
    groups[key].push(h)
  })
  const daily = Object.keys(groups).sort().map((day) => {
    const rows = groups[day]
    let maxT = -Infinity
    let minT = Infinity
    let minH = Infinity
    let maxW = -Infinity
    let maxG = -Infinity
    const dirs = {}
    rows.forEach((h) => {
      maxT = Math.max(maxT, h.temp)
      minT = Math.min(minT, h.temp)
      minH = Math.min(minH, h.humidity)
      maxW = Math.max(maxW, h.wind)
      maxG = Math.max(maxG, h.gust)
      const bucket = Math.round(h.windDir / 10) * 10
      dirs[bucket] = (dirs[bucket] || 0) + 1
    })
    let dominant = 0
    let count = -1
    Object.keys(dirs).forEach((key) => {
      if (dirs[key] > count) {
        count = dirs[key]
        dominant = Number(key)
      }
    })
    return {
      date: day,
      tempMax: maxT,
      tempMin: minT,
      humidityMin: minH,
      windMax: maxW,
      gustMax: maxG,
      precipSum: 0,
      windDir: dominant,
      uvMax: 12
    }
  })
  const hotspotSeeds = [
    { bearing: 52, distance: 8.4, frp: 42, id: 'sim-01' },
    { bearing: 84, distance: 17.8, frp: 61, id: 'sim-02' },
    { bearing: 18, distance: 29.1, frp: 28, id: 'sim-03' },
    { bearing: 136, distance: 42.6, frp: 75, id: 'sim-04' },
    { bearing: 286, distance: 53.2, frp: 18, id: 'sim-05' }
  ]
  const hotspots = hotspotSeeds.map((seed, index) => {
    const point = destinationPoint(center.lat, center.lon, seed.bearing, seed.distance)
    return {
      id: seed.id,
      lat: point.lat,
      lon: point.lon,
      distanceKm: seed.distance,
      bearing: seed.bearing,
      bearingLabel: compass16(seed.bearing),
      satellite: 'CENÁRIO',
      municipality: center.name,
      state: center.uf || '',
      biome: 'Cerrado / pastagem',
      risk: 5,
      frp: seed.frp,
      detectedAt: nowISO,
      simulated: true,
      sequence: index + 1
    }
  })
  return {
    weather: {
      source: 'CENÁRIO SIMULADO',
      simulated: true,
      timezone,
      utcOffsetSeconds: offset,
      elevation: 445,
      fetchedAt: date.getTime(),
      current,
      hourly,
      daily
    },
    hotspots,
    generatedAt: date
  }
}
