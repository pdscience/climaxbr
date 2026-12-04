import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { defaultSource, resolveSource } from '../lib/weatherMapSources.js'
import {
  GRID_TTL_MS, buildGrid, fetchOpenMeteoGrid
} from '../services/openMeteoGrid.js'
import { fetchRainViewerManifest } from '../services/rainViewer.js'

const LAYERS = ['rain', 'heat', 'wind']
const RAIN_CACHE_MS = 120000
const gridCache = new Map()
let rainCache = null

function normalizeLayer(layer) {
  return LAYERS.includes(layer) ? layer : 'rain'
}

function syntheticGrid(weather, meta) {
  const current = (weather && weather.current) || {}
  const points = meta.points.map((point, index) => ({
    ...point,
    temp: Number(current.temp) + ((index % 7) - 3) * 0.4,
    apparent: current.apparent,
    humidity: current.humidity,
    precip: current.precip,
    rain: current.precip,
    wind: current.wind,
    windDir: current.windDir,
    gust: current.gust,
    code: current.code
  }))
  return { ...meta, points }
}

export function useWeatherMapsData({ location, simulation, weather, hotspots, routeLayer } = {}) {
  const activeLayer = ref(normalizeLayer(routeLayer && routeLayer.value))
  const source = ref(defaultSource(activeLayer.value))
  const grid = ref(null)
  const gridState = ref('loading')
  const gridError = ref('')
  const rainHost = ref('')
  const rainFrames = ref([])
  const pastCount = ref(0)
  const frameIndex = ref(0)
  const playing = ref(false)
  const rainState = ref('loading')
  const rainError = ref('')
  let playTimer = null

  function setLayer(layer) {
    const next = normalizeLayer(layer)
    activeLayer.value = next
    source.value = resolveSource(next, source.value)
  }

  function setFrame(index) {
    if (!rainFrames.value.length) return
    const total = rainFrames.value.length
    frameIndex.value = Math.max(0, Math.min(total - 1, Number(index) || 0))
  }

  function stopPlay() {
    if (playTimer) clearInterval(playTimer)
    playTimer = null
  }

  function togglePlay() {
    if (!rainFrames.value.length) return
    if (playing.value) {
      playing.value = false
      stopPlay()
      return
    }
    playing.value = true
    stopPlay()
    playTimer = setInterval(() => {
      const next = frameIndex.value + 1
      setFrame(next >= rainFrames.value.length ? 0 : next)
    }, 700)
  }

  async function loadGrid(force = false) {
    const lat = Number(location && location.value && location.value.lat)
    const lon = Number(location && location.value && location.value.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      gridState.value = 'error'
      gridError.value = 'Localização inválida para a grade.'
      return
    }
    const key = lat.toFixed(3) + ':' + lon.toFixed(3)
    const cached = gridCache.get(key)
    if (!force && cached && Date.now() - cached.at < GRID_TTL_MS) {
      grid.value = cached.data
      gridState.value = 'online'
      gridError.value = ''
      return
    }
    gridState.value = 'loading'
    try {
      const meta = buildGrid(lat, lon)
      const points = await fetchOpenMeteoGrid(meta.points)
      grid.value = { ...meta, points }
      gridCache.set(key, { at: Date.now(), data: grid.value })
      gridState.value = 'online'
      gridError.value = ''
    } catch (error) {
      gridState.value = 'error'
      gridError.value = 'Falha ao carregar a grade meteorológica: ' +
        (error && error.message ? error.message : 'erro de rede') + '.'
    }
  }

  async function loadRain(force = false) {
    if (!force && rainCache && Date.now() - rainCache.at < RAIN_CACHE_MS) {
      applyRain(rainCache.host, rainCache.past, rainCache.nowcast)
      return
    }
    rainState.value = 'loading'
    try {
      const manifest = await fetchRainViewerManifest()
      rainCache = { at: Date.now(), past: manifest.past, nowcast: manifest.nowcast, host: manifest.host }
      applyRain(manifest.host, manifest.past, manifest.nowcast)
    } catch (error) {
      rainState.value = 'error'
      rainError.value = 'Radar RainViewer indisponível: ' +
        (error && error.message ? error.message : 'erro de rede') + '.'
    }
  }

  function applyRain(host, past, nowcast) {
    rainHost.value = host
    rainFrames.value = [...past, ...nowcast]
    pastCount.value = past.length
    frameIndex.value = Math.max(0, past.length - 1)
    rainState.value = 'online'
    rainError.value = ''
  }

  async function refresh(options = {}) {
    const force = Boolean(options && options.force)
    stopPlay()
    playing.value = false
    if (simulation && simulation.value) {
      const lat = Number(location && location.value && location.value.lat)
      const lon = Number(location && location.value && location.value.lon)
      grid.value = syntheticGrid(weather && weather.value, buildGrid(lat, lon))
      gridState.value = 'simulated'
      gridError.value = ''
      rainHost.value = ''
      rainFrames.value = []
      pastCount.value = 0
      rainState.value = 'simulated'
      rainError.value = ''
      return
    }
    await Promise.all([loadGrid(force), loadRain(force)])
  }

  watch(() => [location && location.value && location.value.lat, location && location.value && location.value.lon], () => refresh())
  watch(() => simulation && simulation.value, () => refresh())

  onMounted(refresh)
  onBeforeUnmount(stopPlay)

  return {
    activeLayer, source, grid, gridState, gridError,
    rainHost, rainFrames, pastCount, frameIndex, playing, rainState, rainError,
    setLayer, togglePlay, setFrame, refresh
  }
}
