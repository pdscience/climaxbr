<template>
  <div class="app-shell">
    <div class="tactical-grid" aria-hidden="true"></div>
    <div class="top-flare" aria-hidden="true"></div>

    <svg xmlns="http://www.w3.org/2000/svg" class="absolute h-0 w-0 overflow-hidden" aria-hidden="true">
      <symbol id="i-flame" viewBox="0 0 24 24"><path d="M12 22c4.5 0 7.2-2.7 7.2-6.3 0-2.6-1.4-5-4-7.8-.3 2.4-1.2 4.2-2.7 5.5.2-3.4-.8-6.2-3.1-8.5.2 4.3-4.6 6.4-4.6 10.9 0 3.6 2.7 6.2 7.2 6.2Z"/><path d="M12 18.5c1.4 0 2.2-.9 2.2-2.2 0-1.1-.6-2.1-1.8-3.2-.1 1.1-.6 1.9-1.3 2.4-.5.5-.8 1.2-.8 1.8 0 1.3.8 2.2 1.7 2.2Z"/></symbol>
      <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 20 6.5V12c0 4.8-3.2 8.1-8 9-4.8-.9-8-4.2-8-9V6.5L12 3Z"/></symbol>
      <symbol id="i-thermometer" viewBox="0 0 24 24"><path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0Z"/><path d="M12 9v7"/></symbol>
      <symbol id="i-droplet" viewBox="0 0 24 24"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/><path d="M9.5 14.5a2.8 2.8 0 0 0 2.8 2.8"/></symbol>
      <symbol id="i-wind" viewBox="0 0 24 24"><path d="M3 8h11.5a3.5 3.5 0 1 0-3.5-3.5"/><path d="M3 12h16a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 16h7"/></symbol>
      <symbol id="i-gauge" viewBox="0 0 24 24"><path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 13 4-4"/><path d="M4 17h2M18 17h2M12 21v-4"/></symbol>
      <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
      <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 7v5h-5"/><path d="M20 12a8 8 0 1 0-1.8 5"/></symbol>
      <symbol id="i-map-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
      <symbol id="i-crosshair" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></symbol>
      <symbol id="i-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></symbol>
      <symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></symbol>
      <symbol id="i-play" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7V5Z"/></symbol>
      <symbol id="i-stop" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1"/></symbol>
      <symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></symbol>
      <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
      <symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14 0 18M12 3c-3 3.5-3 14 0 18"/></symbol>
      <symbol id="i-database" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></symbol>
      <symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 3 22 21H2L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5v.1"/></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
      <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
      <symbol id="i-radio" viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="m7 8 10-5M7 14h4M7 17h7"/><circle cx="17" cy="14.5" r="1"/></symbol>
      <symbol id="i-arrow-up" viewBox="0 0 24 24"><path d="M12 21V4"/><path d="m5 11 7-7 7 7"/></symbol>
    </svg>

    <AppHeader
      :local-clock="localClock"
      :zulu-clock="zuluClock"
      :local-date-short="localDateShort"
      :zulu-date-short="zuluDateShort"
      :local-date-long="localDateLong"
      :last-sync-label="lastSyncLabel"
      :utc-offset-label="utcOffsetLabel"
      :simulation="simulation"
      :weather-loading="weatherLoading"
      :inpe-loading="inpeLoading"
      :api="api"
      :data-freshness="dataFreshness"
      :air-state="airState"
      :anomaly-state="anomalyState"
      :alert-settings="alertSettings"
      :alert-enabled="alertEnabled"
      @toggle-simulation="actions.toggleSimulation"
      @refresh="actions.refreshAll"
      @request-alerts="actions.requestAlerts"
      @retry-source="actions.retrySource"
    />

    <AppNav :current="route.name" @open-sources="openSources" />

    <main class="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 sm:py-5">
      <div v-if="simulation" class="sim-banner" role="status">
        <svg class="icon mt-0.5 shrink-0 text-rose-400" aria-hidden="true"><use href="#i-alert"/></svg>
        <div>
          <strong class="mono text-[9px] font-bold uppercase tracking-[.12em]">Cenário crítico simulado ativo</strong>
          <p class="mt-0.5 text-[10px] leading-relaxed text-rose-200/80">Telemetria e focos de calor sintéticos para treinamento e teste da cadeia de comando. Não utilizar para despacho operacional real.</p>
        </div>
      </div>

      <div v-if="weatherError && !simulation" class="warning-banner" role="alert">
        <svg class="icon mt-0.5 shrink-0" aria-hidden="true"><use href="#i-alert"/></svg>
        <div class="flex-1">
          <strong class="mono text-[9px] font-bold uppercase tracking-[.12em]">{{ api.weather.state === 'cache' ? 'Telemetria em cache local' : 'Falha de sincronização meteorológica' }}</strong>
          <p class="mt-0.5 text-[10px] leading-relaxed text-amber-100/75">{{ weatherError }}</p>
        </div>
        <button type="button" class="btn btn-primary ml-auto shrink-0" @click="actions.retrySource('weather')">Tentar novamente</button>
      </div>

      <div v-if="dataWarnings.length && !simulation" class="warning-banner" role="status">
        <svg class="icon mt-0.5 shrink-0" aria-hidden="true"><use href="#i-alert"/></svg>
        <div>
          <strong class="mono text-[9px] font-bold uppercase tracking-[.12em]">Dado suspeito detectado</strong>
          <p class="mt-0.5 text-[10px] leading-relaxed text-amber-100/75">{{ dataWarnings.join(' ') }} Confirme a leitura antes de decidir.</p>
        </div>
      </div>

      <LocationPanel
        :location="location"
        :monitoring-radius="monitoringRadius"
        :coordinate-dms="coordinateDms"
        :coordinate-decimal="coordinateDecimal"
        :timezone-city-label="timezoneCityLabel"
        :city-query="cityQuery"
        :city-results="cityResults"
        :show-city-results="showCityResults"
        :search-loading="searchLoading"
        :search-error="searchError"
        :manual="manual"
        :favorites="favorites"
        :favorite-active="favoriteActive"
        @toggle-favorite="onToggleFavorite"
        @select-favorite="actions.applyLocation"
        @update:cityQuery="cityQuery = $event"
        @show-results="showCityResults = true"
        @hide-results="showCityResults = false"
        @search="actions.searchCities"
        @select-city="actions.selectCity"
        @toggle-manual="actions.toggleManual"
        @update:manual-field="updateManualField"
        @apply-manual="actions.applyManualCoordinates"
      />

      <DashboardView v-if="route.name === 'dashboard'" :dashboard="dashboard" />
      <WeatherMapsView
        v-else-if="route.name === 'maps'"
        :dashboard="dashboard"
        :route-layer="route.layer || 'rain'"
      />
      <FireView
        v-else
        :dashboard="dashboard"
        :firms-key="firmsKey"
        @open-sources="openSources"
      />
    </main>

    <footer class="border-t border-slate-800/70 bg-slate-950/60">
      <div class="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p class="mono text-[8px] uppercase tracking-[.09em] text-slate-600">Fontes: Open-Meteo &bull; RainViewer &bull; INPE/BDQueimadas &bull; NASA FIRMS &bull; Esri / OpenStreetMap &bull; Leaflet</p>
        <p class="mono text-[8px] uppercase tracking-[.09em] text-slate-600">Uso operacional &bull; Defesa Civil / Corpo de Bombeiros Militar</p>
      </div>
    </footer>

    <ApiKeysPanel
      :open="showSources"
      :firms-key="firmsKey"
      @close="showSources = false"
      @update:firms-key="updateFirmsKey"
    />

    <transition name="toast">
      <div v-if="toast" class="toast" :class="{ 'toast-error': toast.type === 'error', 'toast-info': toast.type === 'info' }" role="status" aria-live="polite">
        <svg class="icon icon-sm mt-0.5 shrink-0" aria-hidden="true"><use :href="toast.type === 'error' ? '#i-alert' : (toast.type === 'info' ? '#i-radio' : '#i-check')"/></svg>
        <span>{{ toast.message }}</span>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed as vueComputed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppHeader from './components/AppHeader.vue'
import AppNav from './components/AppNav.vue'
import ApiKeysPanel from './components/ApiKeysPanel.vue'
import LocationPanel from './components/LocationPanel.vue'
import DashboardView from './views/DashboardView.vue'
import WeatherMapsView from './views/WeatherMapsView.vue'
import FireView from './views/FireView.vue'
import { useBrowserPresence } from './composables/useBrowserPresence.js'
import { useDashboardData } from './composables/useDashboardData.js'
import { usePageRoute } from './composables/usePageRoute.js'
import { MONITOR_RADIUS_KM } from './lib/constants.js'
import {
  FIRMS_KEY_STORAGE, clearApiKey, readApiKey, writeApiKey
} from './lib/apiKeys.js'
import { isFavorite, readFavorites, saveFavorites, toggleFavorite } from './lib/favorites.js'
import { locationFromSearch, searchFromLocation } from './lib/urlState.js'

const { state, computed, actions } = useDashboardData()
const { route } = usePageRoute()
const {
  localClock, zuluClock, lastSyncLabel, utcOffsetLabel, localDateShort,
  zuluDateShort, localDateLong, coordinateDms, coordinateDecimal,
  timezoneCityLabel, dataFreshness, dataWarnings, highestRiskLevel
} = computed
const {
  api, location, manual, simulation, weatherLoading, inpeLoading, weatherError,
  cityQuery, cityResults, showCityResults, searchLoading, searchError, toast,
  airState, anomalyState, alertSettings, alertEnabled
} = state

const dashboard = { state, computed, actions }
const monitoringRadius = MONITOR_RADIUS_KM
const favorites = ref(readFavorites())
const favoriteActive = vueComputed(() => isFavorite(favorites.value, location.value))
const storage = typeof localStorage !== 'undefined' ? localStorage : null
const firmsKey = ref(readApiKey(storage, FIRMS_KEY_STORAGE))
const showSources = ref(false)
const presence = useBrowserPresence()
let refreshTimer = null

watch(highestRiskLevel, (level, previous) => {
  presence.apply(level)
  if (previous && level !== previous && (level === 'alto' || level === 'critico')) {
    presence.flash(typeof document !== 'undefined' ? document.querySelector('.app-shell') : null)
  }
}, { immediate: true })

function openSources() {
  showSources.value = true
}

function updateFirmsKey(value) {
  firmsKey.value = value
  if (value) writeApiKey(storage, FIRMS_KEY_STORAGE, value)
  else clearApiKey(storage, FIRMS_KEY_STORAGE)
  actions.notify(value ? 'MAP_KEY do FIRMS salva neste navegador.' : 'MAP_KEY do FIRMS removida.', 'success')
}

function onToggleFavorite() {
  favorites.value = toggleFavorite(favorites.value, location.value)
  saveFavorites(favorites.value)
}

function updateManualField({ field, value }) {
  state.manual[field] = value
}

function locationFromUrl() {
  if (typeof window === 'undefined') return null
  return locationFromSearch(window.location.search)
}

function syncLocationUrl() {
  if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return
  window.history.replaceState(null, '', window.location.pathname + searchFromLocation(location.value) + window.location.hash)
}

watch(() => [location.value.lat, location.value.lon, location.value.name], syncLocationUrl)

onMounted(() => {
  const shared = locationFromUrl()
  if (shared) actions.applyLocation(shared)
  else syncLocationUrl()
  actions.tickClock()
  actions.startClock()
  actions.loadAll()
  refreshTimer = setInterval(() => {
    if (!document.hidden) actions.refreshAll()
  }, 15 * 60 * 1000)
})

onBeforeUnmount(() => {
  actions.stopClock()
  if (refreshTimer) clearInterval(refreshTimer)
  presence.dispose()
})
</script>
