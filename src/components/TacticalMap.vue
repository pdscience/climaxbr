<template>
  <section class="panel map-panel xl:col-span-7" aria-labelledby="mapa-tatico">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Geoprocessamento operacional</p>
        <h2 id="mapa-tatico" class="panel-title">Mapa tático de propagação</h2>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-1.5">
        <select v-model="windyOverlay" class="field-input" style="width:118px;height:28px;padding:0 8px;font-size:10px" aria-label="Camada Windy">
          <option value="wind">Vento</option>
          <option value="temp">Temperatura</option>
          <option value="rain">Chuva</option>
        </select>
        <button type="button" class="btn btn-windy" @click="showWindy = !showWindy">
          {{ showWindy ? 'Voltar Leaflet' : 'Abrir Windy' }}
        </button>
        <span class="pill" :class="hotspots.length ? 'amber' : 'cyan'">{{ hotspots.length }} focos / 48h</span>
        <span class="pill cyan">Raio {{ monitoringRadius }} km</span>
        <span class="pill red">IUF</span>
      </div>
    </header>
    <div class="map-wrap">
      <div ref="mapEl" id="tacticalMap" class="tactical-map" role="application" aria-label="Mapa tático com foco de calor, raio de monitoramento e cone de dispersão da fumaça"></div>

      <div class="map-overlay map-legend-card" aria-label="Legenda do mapa">
        <p class="map-legend-title">Legenda tática</p>
        <div class="map-legend-row"><span class="legend-dot" style="background:#f97316;box-shadow:0 0 8px rgba(249,115,22,.8)"></span><span>Foco de calor</span><b>{{ hotspots.length }}</b></div>
        <div class="map-legend-row"><span class="legend-dot" style="border-radius:2px;background:#0891b2"></span><span>Sede / referência</span></div>
        <div class="map-legend-row"><span class="legend-dot" style="background:transparent;border:1px solid #38bdf8"></span><span>Raio de vigilância</span><b>{{ monitoringRadius }} km</b></div>
        <div class="map-legend-row"><span class="legend-dot" style="background:rgba(245,158,11,.35);border:1px solid #f59e0b"></span><span>Pluma / dispersão</span></div>
        <div class="map-legend-row"><span class="legend-dot" style="background:#fbbf24"></span><span>Vento predominante</span><b>{{ cardinal(downwindDirection) }}</b></div>
      </div>

      <div class="map-overlay map-source-chip">
        <span class="status-dot" :class="simulation ? 'status-sim' : statusDotClass(sourceState)"></span>
        <span>{{ mapSourceLabel }}</span>
      </div>

      <iframe
        v-if="showWindy"
        :src="windyUrl"
        class="windy-frame"
        title="Visual Windy para teste"
        loading="lazy"
        allowfullscreen
        sandbox="allow-scripts allow-same-origin allow-popups"
      ></iframe>

      <div v-if="mapError" class="map-overlay inset-0 z-[600] grid place-items-center bg-slate-950/85 p-6 text-center">
        <div>
          <svg class="icon icon-lg mx-auto text-amber-400" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 21H2L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5v.1"/></svg>
          <p class="mt-2 mono text-[9px] font-bold uppercase tracking-[.1em] text-amber-200">Mapa indisponível</p>
          <p class="mt-1 max-w-xs text-[10px] leading-relaxed text-slate-400">{{ mapError }}</p>
        </div>
      </div>

    </div>
    <footer class="map-footer">
      <span>Varredura: <b>{{ inpeWindowLabel }}</b> &bull; {{ hotspots.length }} focos no raio</span>
      <span v-if="nearestHotspot" class="alert-text">Mais próximo: <b class="text-amber-300">{{ formatDistance(nearestHotspot.distanceKm) }}</b> &bull; setor {{ nearestHotspot.bearingLabel }} &bull; {{ nearestHotspot.satellite }}</span>
      <span v-else>Sem focos georreferenciados no raio de {{ monitoringRadius }} km</span>
      <span>Distâncias em relação à sede <b>{{ location.name }}/{{ location.uf }}</b></span>
      <button v-if="!simulation && !hotspots.length" type="button" class="btn btn-sim shrink-0" @click="emit('toggle-simulation')">
        <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z"/></svg>
        Simular
      </button>
    </footer>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch } from 'vue'
import { useTacticalMap } from '../composables/useTacticalMap.js'
import { DEFAULT_LOCATION, MONITOR_RADIUS_KM } from '../lib/constants.js'
import { compass16, formatDistance } from '../lib/format.js'

const props = defineProps({
  hotspots: { type: Array, default: () => [] },
  current: { type: Object, default: null },
  downwindDirection: { type: Number, default: 0 },
  mapError: { type: String, default: '' },
  location: { type: Object, default: () => ({ ...DEFAULT_LOCATION }) },
  simulation: { type: Boolean, default: false },
  sourceState: { type: String, default: 'loading' },
  lastInpeSync: { type: [Date, String], default: null }
})

const emit = defineEmits(['error', 'toggle-simulation'])

const mapEl = ref(null)
const showWindy = ref(false)
const windyOverlay = ref('wind')
const { initMap, updateMap, dispose } = useTacticalMap({
  mapEl,
  location: computed(() => props.location),
  weather: toRef(props, 'current'),
  hotspots: toRef(props, 'hotspots'),
  downwindDirection: toRef(props, 'downwindDirection'),
  onError: (message) => emit('error', message)
})

const monitoringRadius = MONITOR_RADIUS_KM
const windyUrl = computed(() => {
  const lat = Number(props.location && props.location.lat)
  const lon = Number(props.location && props.location.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return ''
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    detailLat: String(lat),
    detailLon: String(lon),
    zoom: '9',
    level: 'surface',
    overlay: windyOverlay.value,
    menu: '',
    message: '',
    marker: '',
    calendar: 'now',
    pressure: '',
    type: 'map',
    location: 'coordinates',
    detail: 'true',
    metricTemp: '°C',
    metricWind: 'km/h',
    radarRange: '-1'
  })
  return 'https://embed.windy.com/embed2.html?' + params.toString()
})
const nearestHotspot = computed(() => (props.hotspots.length ? props.hotspots[0] : null))
const inpeWindowLabel = computed(() => {
  if (!props.lastInpeSync) return 'janela de 48 h'
  try {
    return '48 h até ' + new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(props.lastInpeSync)) + 'Z'
  } catch (err) {
    return 'janela de 48 h'
  }
})
const mapSourceLabel = computed(() => {
  if (props.simulation) return 'Camada simulada'
  if (props.sourceState === 'loading') return 'Inpe — varredura'
  if (props.sourceState === 'error') return 'Inpe — indisponível'
  if (props.sourceState === 'empty') return 'Inpe — sem focos'
  return 'Inpe / BDQueimadas — 48h'
})
const hotspotEmptyTitle = computed(() => {
  if (props.simulation) return 'Camada simulada sem focos'
  if (props.sourceState === 'loading') return 'Varredura de focos em andamento'
  if (props.sourceState === 'error') return 'Camada de focos INPE indisponível'
  return 'Nenhum foco ativo nas últimas 48 h'
})
const hotspotEmptyText = computed(() => {
  if (props.simulation) return 'O cenário de treinamento não gerou focos dentro do raio.'
  if (props.sourceState === 'loading') return 'Consultando o serviço WFS do INPE/BDQueimadas para o raio de ' + MONITOR_RADIUS_KM + ' km.'
  if (props.sourceState === 'error') return 'Falha de rede ou CORS na consulta ao INPE. A telemetria meteorológica permanece válida; ative o cenário simulado para treinar a resposta.'
  return 'A varredura oficial não identificou focos de calor no raio de ' + MONITOR_RADIUS_KM + ' km. A ameaça meteorológica continua sendo monitorada.'
})

function cardinal(degrees) {
  return compass16(degrees)
}

function statusDotClass(state) {
  return 'status-' + (state || 'loading')
}

watch(
  () => [props.current, props.hotspots, props.downwindDirection, props.location && props.location.lat, props.location && props.location.lon, props.simulation],
  () => nextTick(() => updateMap(false))
)

onMounted(() => nextTick(() => initMap()))
onBeforeUnmount(() => dispose())
</script>
