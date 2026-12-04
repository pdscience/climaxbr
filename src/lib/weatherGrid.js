import { numeric } from './format.js'

const TEMP_STOPS = [
  [-10, '#3b82f6'],
  [10, '#22d3ee'],
  [20, '#fbbf24'],
  [30, '#fb923c'],
  [40, '#b91c1c']
]

const WIND_STOPS = [
  [0, '#38bdf8'],
  [20, '#34d399'],
  [40, '#fbbf24'],
  [60, '#fb923c'],
  [80, '#ef4444']
]

function hexToRgb(hex) {
  const value = parseInt(String(hex).slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function rgbToHex(rgb) {
  return '#' + rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')
}

function colorAt(stops, value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return stops[0][1]
  if (number <= stops[0][0]) return stops[0][1]
  for (let index = 1; index < stops.length; index++) {
    const [limit, color] = stops[index]
    if (number <= limit) {
      const [previousLimit, previousColor] = stops[index - 1]
      const ratio = (number - previousLimit) / (limit - previousLimit)
      const from = hexToRgb(previousColor)
      const to = hexToRgb(color)
      return rgbToHex([
        from[0] + (to[0] - from[0]) * ratio,
        from[1] + (to[1] - from[1]) * ratio,
        from[2] + (to[2] - from[2]) * ratio
      ])
    }
  }
  return stops[stops.length - 1][1]
}

export function temperatureColor(temp) {
  return colorAt(TEMP_STOPS, temp)
}

export function windColor(speed) {
  return colorAt(WIND_STOPS, speed)
}

export function buildGrid(lat, lon, options = {}) {
  const spanKm = Math.max(10, Number(options.spanKm) || 160)
  const pointsCount = Math.max(2, Number(options.points) || 7)
  const centerLat = Math.max(-85, Math.min(85, Number(lat) || 0))
  const centerLon = Math.max(-180, Math.min(180, Number(lon) || 0))
  const halfLat = spanKm / 2 / 110.574
  const lonScale = Math.max(Math.cos((centerLat * Math.PI) / 180), 0.2)
  const halfLon = spanKm / 2 / (111.320 * lonScale)
  const steps = pointsCount - 1
  const south = Math.max(-85, centerLat - halfLat)
  const north = Math.min(85, centerLat + halfLat)
  const west = Math.max(-180, centerLon - halfLon)
  const east = Math.min(180, centerLon + halfLon)
  const points = []
  for (let row = 0; row < pointsCount; row++) {
    const pLat = north - (row * (north - south)) / steps
    for (let col = 0; col < pointsCount; col++) {
      const pLon = west + (col * (east - west)) / steps
      points.push({ lat: pLat, lon: pLon })
    }
  }
  return {
    points,
    bounds: [[south, west], [north, east]],
    rows: pointsCount,
    cols: pointsCount
  }
}

export function normalizeGridResponse(payload, points) {
  const list = Array.isArray(payload) ? payload : [payload]
  return (points || []).map((point, index) => {
    const entry = list[index] || {}
    const current = entry.current || entry || {}
    return {
      lat: point.lat,
      lon: point.lon,
      temp: numeric(current.temperature_2m, null),
      apparent: numeric(current.apparent_temperature, null),
      humidity: numeric(current.relative_humidity_2m, null),
      precip: numeric(current.precipitation, null),
      rain: numeric(current.rain, null),
      wind: numeric(current.wind_speed_10m, null),
      windDir: numeric(current.wind_direction_10m, null),
      gust: numeric(current.wind_gusts_10m, null),
      code: numeric(current.weather_code, null)
    }
  })
}

export function sampledWindPoints(grid) {
  if (!grid || !Array.isArray(grid.points) || !grid.rows || !grid.cols) return []
  const { points, rows, cols } = grid
  if (rows < 5 || cols < 5) return points.slice()
  const centerRow = Math.floor((rows - 1) / 2)
  const centerCol = Math.floor((cols - 1) / 2)
  return points.filter((point, index) => {
    const row = Math.floor(index / cols)
    const col = index % cols
    return (row % 2 === 0 && col % 2 === 0) || (row === centerRow && col === centerCol)
  })
}

export function sampleGrid(grid, lat, lon, key) {
  if (!grid || !Array.isArray(grid.points) || !grid.bounds || !grid.rows || !grid.cols) return null
  const [[south, west], [north, east]] = grid.bounds
  if (!(north > south) || !(east > west)) return null
  const rowFloat = ((Number(lat) - south) / (north - south)) * (grid.rows - 1)
  const colFloat = ((Number(lon) - west) / (east - west)) * (grid.cols - 1)
  if (!Number.isFinite(rowFloat) || !Number.isFinite(colFloat)) return null
  if (rowFloat < 0 || colFloat < 0 || rowFloat > grid.rows - 1 || colFloat > grid.cols - 1) return null
  const row0 = Math.floor(rowFloat)
  const col0 = Math.floor(colFloat)
  const row1 = Math.min(row0 + 1, grid.rows - 1)
  const col1 = Math.min(col0 + 1, grid.cols - 1)
  const dy = rowFloat - row0
  const dx = colFloat - col0
  const valueAt = (row, col) => {
    const point = grid.points[row * grid.cols + col]
    if (!point) return null
    const value = Number(point[key])
    return Number.isFinite(value) ? value : null
  }
  const a = valueAt(row0, col0)
  const b = valueAt(row0, col1)
  const c = valueAt(row1, col0)
  const d = valueAt(row1, col1)
  if (a === null || b === null || c === null || d === null) return null
  const top = a * (1 - dx) + b * dx
  const bottom = c * (1 - dx) + d * dx
  return top * (1 - dy) + bottom * dy
}
