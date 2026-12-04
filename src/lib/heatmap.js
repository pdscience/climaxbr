import { buildGrid, sampleGrid, temperatureColor } from './weatherGrid.js'

function rgb(hex) {
  const value = parseInt(String(hex).slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function smoothstep(t) {
  return t * t * (3 - 2 * t)
}

export function heatmapAlpha(x, y, size, options = {}) {
  const start = Number.isFinite(Number(options.fadeStart)) ? Number(options.fadeStart) : 0.55
  const half = (size - 1) / 2
  if (!(half > 0)) return 255
  const dx = (x - half) / half
  const dy = (y - half) / half
  const radius = Math.sqrt(dx * dx + dy * dy)
  if (radius <= start) return 255
  if (radius >= 1) return 0
  return Math.round(255 * (1 - smoothstep((radius - start) / (1 - start))))
}

export function heatmapDataUrl(grid, options = {}) {
  if (typeof document === 'undefined' || !grid || !grid.bounds) return ''
  const size = Math.max(32, Number(options.size) || 256)
  const key = options.key || 'temp'
  const colorFor = typeof options.color === 'function' ? options.color : temperatureColor
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return ''
  const image = context.createImageData(size, size)
  const [[south, west], [north, east]] = grid.bounds
  for (let y = 0; y < size; y++) {
    const lat = north - (y / (size - 1)) * (north - south)
    for (let x = 0; x < size; x++) {
      const lon = west + (x / (size - 1)) * (east - west)
      const value = sampleGrid(grid, lat, lon, key)
      if (value === null) continue
      const [r, g, b] = rgb(colorFor(value))
      const offset = (y * size + x) * 4
      image.data[offset] = r
      image.data[offset + 1] = g
      image.data[offset + 2] = b
      image.data[offset + 3] = heatmapAlpha(x, y, size, options)
    }
  }
  context.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
