<template>
  <section class="panel location-panel" aria-labelledby="area-vigilancia">
    <div class="relative z-30 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="eyebrow">Área de vigilância</span>
          <span class="pill green"><span class="status-dot status-online"></span>Monitoramento ativo</span>
          <span class="pill cyan">Raio {{ monitoringRadius }} km</span>
        </div>
        <div class="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 id="area-vigilancia" class="location-title">{{ location.name }}</h2>
          <span v-if="location.uf" class="location-uf">/ {{ location.uf }}</span>
        </div>
        <div class="location-meta">
          <span><b>{{ coordinateDms }}</b></span>
          <span class="text-slate-700">•</span>
          <span>{{ coordinateDecimal }}</span>
          <span class="text-slate-700">•</span>
          <span>{{ timezoneCityLabel }}</span>
          <span v-if="location.population" class="text-slate-700">•</span>
          <span v-if="location.population">População {{ formatInteger(location.population) }}</span>
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" class="btn btn-ghost" @click="emit('toggle-favorite')">
            <svg class="icon icon-sm" aria-hidden="true"><use href="#i-map-pin"/></svg>
            {{ favoriteActive ? 'Remover dos favoritos' : 'Salvar nos favoritos' }}
          </button>
          <button
            v-for="favorite in favorites"
            :key="favorite.lat + ':' + favorite.lon"
            type="button"
            class="pill cyan"
            :title="'Ir para ' + favorite.name"
            @click="emit('select-favorite', favorite)"
          >
            {{ favorite.name }}<span v-if="favorite.uf">/{{ favorite.uf }}</span>
          </button>
        </div>
      </div>

      <div class="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:items-center">
        <form class="search-box w-full sm:w-[310px]" @submit.prevent="emit('search')">
          <svg class="icon icon-sm search-icon" aria-hidden="true"><use href="#i-search"/></svg>
          <label class="sr-only" for="city-search">Buscar município brasileiro</label>
          <input id="city-search" :value="cityQuery" class="search-input" type="search" autocomplete="off" placeholder="Buscar município brasileiro" @focus="emit('show-results')" @input="onQueryInput" @keydown.esc="emit('hide-results')" />
          <button type="submit" class="btn search-submit" :disabled="searchLoading">
            <span v-if="!searchLoading">Buscar</span>
            <svg v-else class="icon icon-sm spin" aria-hidden="true"><use href="#i-refresh"/></svg>
          </button>
          <div v-if="showCityResults && (searchLoading || cityResults.length || searchError)" class="search-results" role="listbox" aria-label="Resultados de municípios">
            <div v-if="searchLoading" class="px-3 py-3 mono text-[9px] uppercase tracking-[.08em] text-slate-500">Consultando base geográfica...</div>
            <div v-else-if="searchError" class="px-3 py-3 text-[10px] leading-relaxed text-amber-200/80">{{ searchError }}</div>
            <button v-for="result in cityResults" :key="result.id" type="button" class="search-result" role="option" @click="emit('select-city', result)">
              <span>
                <strong>{{ result.name }}</strong>
                <small>{{ result.admin1 }} &bull; {{ result.country }}</small>
              </span>
              <span class="coord">{{ formatCoordinate(result.latitude) }}<br />{{ formatCoordinate(result.longitude) }}</span>
            </button>
          </div>
        </form>

        <button type="button" class="btn shrink-0" @click="emit('toggle-manual')" :aria-expanded="manual.open">
          <svg class="icon icon-sm" aria-hidden="true"><use href="#i-crosshair"/></svg>
          Coordenadas
          <svg class="icon icon-sm transition-transform" :class="{ 'rotate-180': manual.open }" aria-hidden="true"><use href="#i-chevron"/></svg>
        </button>
      </div>
    </div>

    <transition name="fade">
      <form v-if="manual.open" class="manual-panel" @submit.prevent="emit('apply-manual')">
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_auto] lg:items-end">
          <div>
            <label class="field-label" for="manual-lat">Latitude decimal</label>
            <input id="manual-lat" :value="manual.lat" class="field-input" type="text" inputmode="decimal" placeholder="-22.22111" @input="onManualInput('lat', $event)" />
          </div>
          <div>
            <label class="field-label" for="manual-lon">Longitude decimal</label>
            <input id="manual-lon" :value="manual.lon" class="field-input" type="text" inputmode="decimal" placeholder="-54.80556" @input="onManualInput('lon', $event)" />
          </div>
          <div>
            <label class="field-label" for="manual-label">Denominação do ponto</label>
            <input id="manual-label" :value="manual.label" class="field-input" type="text" maxlength="48" placeholder="Ex.: Distrito de Itahum" @input="onManualInput('label', $event)" />
          </div>
          <button type="submit" class="btn btn-primary h-9">Aplicar coordenadas</button>
        </div>
        <p v-if="manual.error" class="mt-2 mono text-[9px] text-rose-300">{{ manual.error }}</p>
        <p class="mt-2 mono text-[8px] uppercase tracking-[.06em] text-slate-600">Formato WGS 84 (EPSG:4326). A busca por município utiliza a base geográfica Open-Meteo.</p>
      </form>
    </transition>
  </section>
</template>

<script setup>
import { formatCoordinate, formatInteger } from '../lib/format.js'

defineProps({
  location: { type: Object, required: true },
  monitoringRadius: { type: Number, required: true },
  coordinateDms: { type: String, default: '' },
  coordinateDecimal: { type: String, default: '' },
  timezoneCityLabel: { type: String, default: '' },
  cityQuery: { type: String, default: '' },
  cityResults: { type: Array, default: () => [] },
  showCityResults: { type: Boolean, default: false },
  searchLoading: { type: Boolean, default: false },
  searchError: { type: String, default: '' },
  manual: { type: Object, required: true },
  favorites: { type: Array, default: () => [] },
  favoriteActive: { type: Boolean, default: false }
})

const emit = defineEmits([
  'update:cityQuery', 'show-results', 'hide-results', 'search',
  'select-city', 'toggle-manual', 'update:manual-field', 'apply-manual',
  'toggle-favorite', 'select-favorite'
])

function onQueryInput(event) {
  emit('update:cityQuery', event.target.value)
  emit('hide-results')
}

function onManualInput(field, event) {
  emit('update:manual-field', { field, value: event.target.value })
}
</script>
