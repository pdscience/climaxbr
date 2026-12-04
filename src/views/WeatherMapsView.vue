<template>
  <div class="weather-page">
    <PageHeader eyebrow="Geoprocessamento meteorológico">
      <template #title>Mapas Meteorológicos</template>
      <template #subtitle>Chuva, calor e vento sobre a área de vigilância de {{ location.name }}/{{ location.uf }}</template>
      <template #meta>
        <div class="flex flex-wrap justify-end gap-1.5">
          <span class="pill cyan">RainViewer</span>
          <span class="pill">Open-Meteo</span>
          <span class="pill cyan">INPE 48h</span>
        </div>
      </template>
    </PageHeader>

    <div class="weather-layout">
      <section class="panel weather-map-panel" aria-labelledby="mapa-meteorologico">
        <WeatherLayerControls
          :layer="activeLayer"
          :past-count="pastCount"
          :playing="playing"
          :frame-index="frameIndex"
          :frame-count="rainFrames.length"
          @update:layer="onLayerChange"
          @toggle-play="togglePlay"
          @update:frame-index="setFrame"
        />

        <div class="map-wrap">
          <div ref="mapEl" id="mapa-meteorologico" class="weather-map" role="application" aria-label="Mapa meteorológico interativo"></div>

          <div class="map-overlay map-source-new">
            <span class="status-dot" :class="statusClass"></span>
            <span>{{ sourceLabel }}</span>
            <span v-if="activeLayer === 'rain' && rainFrames.length" class="text-slate-500">
              {{ frameTimeLabel }}{{ isForecastFrame(frameIndex, pastCount) ? ' (previsão)' : '' }}
            </span>
          </div>

          <div v-if="gridState === 'loading' || rainState === 'loading'" class="map-overlay map-loading-new">
            <svg class="icon spin" aria-hidden="true"><use href="#i-refresh"/></svg>
            <span>Sincronizando camadas...</span>
          </div>

          <div v-if="mapError || gridError || rainError" class="map-overlay map-warning-new" role="status">
            <svg class="icon icon-sm shrink-0" aria-hidden="true"><use href="#i-alert"/></svg>
            <span>{{ mapError || gridError || rainError }}</span>
          </div>

          <div v-if="simulation" class="map-overlay map-sim-new">
            Camada simulada &bull; fontes externas pausadas
          </div>
        </div>

        <footer class="map-footer weather-map-footer">
          <MapLegend :layer="activeLayer" :source="source" />
          <div class="flex flex-wrap items-center gap-2">
            <label class="map-toggle">
              <input v-model="showFire" type="checkbox" />
              <span>Focos INPE 48h</span>
            </label>
            <a href="#/focos" class="btn btn-ghost">Ver página de focos</a>
            <button type="button" class="btn btn-ghost" @click="forceRefresh">
              <svg class="icon icon-sm" aria-hidden="true"><use href="#i-refresh"/></svg>
              Atualizar
            </button>
          </div>
        </footer>
      </section>

      <aside class="weather-sidebar">
        <WeatherInfoCards
          :layer="activeLayer"
          :current="current"
          :hours="hours"
          :daily="daily"
          :hotspots="displayHotspots"
        />
        <WeatherTimeline :layer="activeLayer" :hours="hours" />
        <div class="panel weather-note">
          <p class="eyebrow">Governança do dado</p>
          <p>
            A camada visual {{ activeLayer === 'rain' ? 'é o radar do RainViewer (2 horas passadas + previsão de 30 min quando disponível)' : 'é calculada pelo Open-Meteo' }}.
            Números, gráficos e alertas usam a telemetria Open-Meteo já validada na Sala de Situação.
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import {
  computed as vueComputed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch
} from 'vue'
import { usePageRoute } from '../composables/usePageRoute.js'
import { LAYER_TO_QUERY } from '../lib/weatherMapSources.js'
import MapLegend from '../components/MapLegend.vue'
import PageHeader from '../components/PageHeader.vue'
import WeatherInfoCards from '../components/WeatherInfoCards.vue'
import WeatherLayerControls from '../components/WeatherLayerControls.vue'
import WeatherTimeline from '../components/WeatherTimeline.vue'
import { useWeatherMap } from '../composables/useWeatherMap.js'
import { useWeatherMapsData } from '../composables/useWeatherMapsData.js'
import { getUpcomingHours } from '../lib/forecast.js'
import { isForecastFrame } from '../lib/radarFrames.js'
import { rainViewerFrameLabel } from '../services/rainViewer.js'

const props = defineProps({
  dashboard: { type: Object, required: true },
  routeLayer: { type: String, default: 'rain' }
})

const { state, computed } = props.dashboard
const { location, simulation } = state
const { current, displayWeather, displayHotspots } = computed

const route = usePageRoute()
const data = useWeatherMapsData({
  location,
  simulation,
  weather: displayWeather,
  hotspots: displayHotspots,
  routeLayer: toRef(props, 'routeLayer')
})

const {
  activeLayer, source, gridState, gridError, rainHost, rainFrames, pastCount,
  frameIndex, playing, rainState, rainError, setLayer,
  togglePlay, setFrame, refresh
} = data

const mapEl = ref(null)
const showFire = ref(false)
const mapError = ref('')
const hours = vueComputed(() => getUpcomingHours(displayWeather.value, 24))
const daily = vueComputed(() => (displayWeather.value && displayWeather.value.daily) || [])
const rainFrame = vueComputed(() => rainFrames.value[frameIndex.value] || null)
const frameTimeLabel = vueComputed(() => rainViewerFrameLabel(rainFrames.value[frameIndex.value] && rainFrames.value[frameIndex.value].time))

watch(() => props.routeLayer, (next) => {
  if (['rain', 'heat', 'wind'].includes(next) && activeLayer.value !== next) setLayer(next)
})

const statusClass = vueComputed(() => {
  if (simulation.value) return 'status-sim'
  if (source.value === 'rainviewer') return rainState.value === 'error' ? 'status-error' : 'status-online'
  return gridState.value === 'error' ? 'status-error' : 'status-online'
})
const sourceLabel = vueComputed(() => {
  if (simulation.value) return 'Camada simulada'
  if (source.value === 'rainviewer') return 'Radar RainViewer'
  return 'Open-Meteo'
})

const map = useWeatherMap({
  mapEl,
  location,
  activeLayer,
  source,
  grid: data.grid,
  hotspots: displayHotspots,
  showFire,
  rainHost,
  rainFrame,
  simulation,
  onError: (message) => { mapError.value = message }
})

watch(
  () => [activeLayer.value, source.value, data.grid.value, frameIndex.value, rainHost.value, showFire.value],
  () => nextTick(() => map.updateMap())
)

function onLayerChange(layer) {
  setLayer(layer)
  route.navigate('maps', { layer })
}

function forceRefresh() {
  refresh({ force: true })
}

onMounted(() => {
  nextTick(() => map.initMap())
})
onBeforeUnmount(() => map.dispose())
</script>
