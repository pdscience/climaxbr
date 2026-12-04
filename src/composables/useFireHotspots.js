import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { haversineKm } from '../lib/geo.js'
import { fetchInpeHotspots } from '../services/inpe.js'

const CACHE_TTL_MS = 600000
const cache = new Map()

export function useFireHotspots({ location, simulation, simulatedHotspots, firmsMapKey } = {}) {
  const radiusKm = ref(120)
  const hotspots = ref([])
  const loading = ref(false)
  const error = ref('')
  const state = ref('loading')
  const lastSync = ref(null)

  const stats = computed(() => {
    const list = hotspots.value || []
    const frp = list.map((item) => Number(item.frp)).filter(Number.isFinite)
    return {
      count: list.length,
      nearest: list.length ? list[0] : null,
      maxFrp: frp.length ? Math.max(...frp) : null,
      municipalities: new Set(list.map((item) => item.municipality).filter(Boolean)).size,
      satellites: new Set(list.map((item) => item.satellite).filter(Boolean)).size,
      simulated: Boolean(simulation && simulation.value)
    }
  })

  async function refresh() {
    loading.value = true
    error.value = ''
    const lat = Number(location && location.value && location.value.lat)
    const lon = Number(location && location.value && location.value.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      state.value = 'error'
      error.value = 'Localização inválida para a varredura de focos.'
      loading.value = false
      return
    }
    if (simulation && simulation.value) {
      const list = (simulatedHotspots && simulatedHotspots.value ? simulatedHotspots.value : [])
        .filter((item) => haversineKm(lat, lon, item.lat, item.lon) <= radiusKm.value)
      hotspots.value = list
      state.value = 'simulated'
      lastSync.value = new Date()
      loading.value = false
      return
    }
    const radius = radiusKm.value
    const key = lat.toFixed(3) + ':' + lon.toFixed(3) + ':' + radius
    const cached = cache.get(key)
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      hotspots.value = cached.hotspots
      state.value = cached.hotspots.length ? 'online' : 'empty'
      lastSync.value = new Date(cached.at)
      loading.value = false
      return
    }
    try {
      const result = await fetchInpeHotspots(lat, lon, radius, { maxFeatures: 400, limit: 150 })
      hotspots.value = result.hotspots || []
      cache.set(key, { at: Date.now(), hotspots: hotspots.value })
      state.value = hotspots.value.length ? 'online' : 'empty'
      lastSync.value = new Date()
    } catch (err) {
      hotspots.value = []
      state.value = 'error'
      error.value = 'Falha na consulta ao INPE/BDQueimadas: ' +
        (err && err.message ? err.message : 'erro de rede') + '.'
    } finally {
      loading.value = false
    }
  }

  watch(() => [location && location.value && location.value.lat, location && location.value && location.value.lon, radiusKm.value], () => refresh())
  watch(() => simulation && simulation.value, () => refresh())
  onMounted(refresh)
  onBeforeUnmount(() => { loading.value = false })

  return { radiusKm, hotspots, stats, loading, error, state, lastSync, refresh }
}
