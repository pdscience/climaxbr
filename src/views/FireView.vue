<template>
  <div class="fire-page">
    <PageHeader eyebrow="Varredura operacional" :current="'fire'">
      <template #title>Focos de Calor</template>
      <template #subtitle>Detecções INPE/BDQueimadas em 48h e camada NASA FIRMS opcional em {{ location.name }}/{{ location.uf }}</template>
      <template #meta>
        <div class="flex flex-wrap justify-end gap-1.5">
          <span class="pill" :class="fireState === 'simulated' ? 'amber' : 'cyan'">{{ fireState === 'simulated' ? 'Simulação' : 'INPE 48h' }}</span>
          <span class="pill">{{ radiusKm }} km</span>
          <span class="pill" :class="firmsMapKey ? 'amber' : ''">{{ firmsMapKey ? 'FIRMS ativo' : 'FIRMS opcional' }}</span>
        </div>
      </template>
    </PageHeader>

    <div class="fire-layout">
      <section class="panel fire-map-panel" aria-labelledby="mapa-focos">
        <div class="fire-toolbar">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="eyebrow">Raio</span>
            <button
              v-for="option in radiusOptions"
              :key="option"
              type="button"
              class="btn btn-ghost radius-button"
              :class="{ 'is-active': radiusKm === option }"
              @click="radiusKm = option"
            >{{ option }} km</button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <label class="map-toggle">
              <input v-model="showPlume" type="checkbox" />
              <span>Pluma de dispersão</span>
            </label>
            <select v-if="firmsMapKey" v-model="firmsLayer" class="field-input firms-select" aria-label="Camada NASA FIRMS">
              <option value="viirs24">FIRMS VIIRS 24h</option>
              <option value="viirs48">FIRMS VIIRS 48h</option>
              <option value="viirs7">FIRMS VIIRS 7d</option>
            </select>
            <button type="button" class="btn btn-ghost" @click="map.focus()">Reenquadrar</button>
            <button type="button" class="btn btn-ghost" @click="refresh">
              <svg class="icon icon-sm" aria-hidden="true"><use href="#i-refresh"/></svg>
              Atualizar
            </button>
          </div>
        </div>

        <div class="map-wrap">
          <div ref="mapEl" id="mapa-focos" class="fire-map" role="application" aria-label="Mapa de focos de calor, raio de vigilância e camada FIRMS opcional"></div>
          <div class="map-overlay map-source-new">
            <span class="status-dot" :class="statusClass"></span>
            <span>{{ sourceLabel }}</span>
          </div>
          <div v-if="loading" class="map-overlay map-loading-new">
            <svg class="icon spin" aria-hidden="true"><use href="#i-refresh"/></svg>
            <span>Varrendo focos...</span>
          </div>
          <div v-if="mapError || error" class="map-overlay map-warning-new" role="status">
            <svg class="icon icon-sm shrink-0" aria-hidden="true"><use href="#i-alert"/></svg>
            <span>{{ mapError || error }}</span>
            <button type="button" class="btn btn-ghost" @click="refresh">Tentar novamente</button>
          </div>
        </div>

        <footer class="map-footer fire-map-footer">
          <span>Varredura: <b>{{ windowLabel }}</b> &bull; {{ hotspots.length }} focos no raio de {{ radiusKm }} km</span>
          <span v-if="stats.nearest">Mais próximo: <b class="text-amber-300">{{ formatDistance(stats.nearest.distanceKm) }}</b> &bull; setor {{ stats.nearest.bearingLabel }}</span>
          <span v-else>Sem focos georreferenciados no raio selecionado</span>
        </footer>
      </section>

      <aside class="fire-sidebar">
        <FireSummary
          :stats="stats"
          :fire-risk="fireRisk"
          :current="current"
          :downwind-direction="downwindDirection"
          :last-sync="lastSync"
        />
        <FireSourceCard
          :firms-map-key="firmsMapKey"
          :state="fireState"
          :last-sync="lastSync"
          @open-sources="emit('open-sources')"
        />
      </aside>
    </div>

    <FireTable
      :hotspots="hotspots"
      :loading="loading"
      :error="error"
      @retry="refresh"
      @download="downloadCsv"
    />
  </div>
</template>

<script setup>
import {
  computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch
} from 'vue'
import FireSourceCard from '../components/FireSourceCard.vue'
import FireSummary from '../components/FireSummary.vue'
import FireTable from '../components/FireTable.vue'
import PageHeader from '../components/PageHeader.vue'
import { useFireHotspots } from '../composables/useFireHotspots.js'
import { useFireMap } from '../composables/useFireMap.js'
import { formatDistance } from '../lib/format.js'
import { hotspotsToCsv } from '../lib/fireExport.js'

const props = defineProps({
  dashboard: { type: Object, required: true },
  firmsMapKey: { type: String, default: '' }
})
const emit = defineEmits(['open-sources'])

const { state, computed: derived } = props.dashboard
const { location, simulation } = state
const { current, displayHotspots, downwindDirection, fireRisk } = derived

const {
  radiusKm, hotspots, stats, loading, error, state: fireState, lastSync, refresh
} = useFireHotspots({
  location,
  simulation,
  simulatedHotspots: displayHotspots,
  firmsMapKey: toRef(props, 'firmsMapKey')
})

const mapEl = ref(null)
const showPlume = ref(true)
const firmsLayer = ref('viirs24')
const mapError = ref('')
const radiusOptions = [60, 120, 250]

const map = useFireMap({
  mapEl,
  location,
  hotspots,
  downwindDirection,
  radiusKm,
  firmsMapKey: toRef(props, 'firmsMapKey'),
  firmsLayer,
  showPlume,
  onError: (message) => { mapError.value = message }
})

const stateLabel = computed(() => fireState.value === 'simulated' ? 'Camada simulada' : 'INPE / BDQueimadas 48h')
const sourceLabel = computed(() => stateLabel.value)
const statusClass = computed(() => {
  if (fireState.value === 'simulated') return 'status-sim'
  if (fireState.value === 'error') return 'status-error'
  if (fireState.value === 'empty') return 'status-empty'
  return 'status-online'
})
const windowLabel = computed(() => {
  if (!lastSync.value) return '48 h'
  try {
    return '48 h até ' + new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'UTC',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(lastSync.value)) + ' UTC'
  } catch (err) {
    return '48 h'
  }
})

watch(
  () => [hotspots.value, radiusKm.value, props.firmsMapKey, firmsLayer.value, showPlume.value],
  () => nextTick(() => map.updateMap())
)

function downloadCsv() {
  const csv = hotspotsToCsv(hotspots.value)
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'CLIMAXBR_focos_' + new Date().toISOString().slice(0, 10) + '.csv'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

onMounted(() => nextTick(() => map.initMap()))
onBeforeUnmount(() => map.dispose())
</script>
