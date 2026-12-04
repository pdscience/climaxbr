import { fetchJSON } from './http.js'

export const RAINVIEWER_MANIFEST_URL = 'https://api.rainviewer.com/public/weather-maps.json'

export async function fetchRainViewerManifest() {
  const data = await fetchJSON(RAINVIEWER_MANIFEST_URL, { timeoutMs: 10000 })
  const host = data && data.host
  const radar = (data && data.radar) || {}
  const past = Array.isArray(radar.past) ? radar.past : []
  if (!host || !past.length) throw new Error('manifesto de radar incompleto')
  const normalize = (frames) => (frames || [])
    .map((frame) => ({ time: frame && frame.time, path: frame && frame.path }))
    .filter((frame) => Boolean(frame.path))
  const pastFrames = normalize(past)
  if (!pastFrames.length) throw new Error('manifesto de radar incompleto')
  const nowcast = normalize(Array.isArray(radar.nowcast) ? radar.nowcast : [])
  return { host, past: pastFrames, nowcast, generatedAt: Date.now() }
}

export function rainViewerTileUrl(host, frame, options = {}) {
  const size = Number(options.size) || 256
  const color = options.color === undefined ? 2 : options.color
  const variant = options.options || '1_1'
  return host + frame.path + '/' + size + '/{z}/{x}/{y}/' + color + '/' + variant + '.png'
}

export function rainViewerFrameLabel(time) {
  const date = new Date(Number(time) * 1000)
  if (Number.isNaN(date.getTime())) return '--:--'
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(date)
}
