<template>
  <div class="info-card-grid fire-summary">
    <article class="info-card">
      <p class="metric-label">Focos no raio</p>
      <p class="info-card-value tabular">{{ stats.count }}</p>
      <p class="metric-sub">{{ stats.simulated ? 'Cenário simulado' : 'INPE / BDQueimadas · 48h' }}</p>
    </article>
    <article class="info-card">
      <p class="metric-label">Foco mais próximo</p>
      <p class="info-card-value">{{ stats.nearest ? formatDistance(stats.nearest.distanceKm) : 'Sem focos' }}</p>
      <p class="metric-sub">{{ stats.nearest ? 'Setor ' + stats.nearest.bearingLabel : 'Nenhum foco georreferenciado' }}</p>
    </article>
    <article class="info-card">
      <p class="metric-label">FRP máximo</p>
      <p class="info-card-value tabular">{{ stats.maxFrp === null ? '--' : formatNumber(stats.maxFrp, 1) }}</p>
      <p class="metric-sub">Potência radiativa estimada</p>
    </article>
    <article class="info-card">
      <p class="metric-label">Risco de queimadas</p>
      <p class="info-card-value">{{ fireRisk ? fireRisk.meta.short : '--' }}</p>
      <p class="metric-sub">{{ fireRisk ? 'Score ' + fireRisk.score : 'Sem leitura' }}</p>
    </article>
    <article class="info-card">
      <p class="metric-label">Vento / pluma</p>
      <p class="info-card-value">{{ compass16(downwindDirection) }}</p>
      <p class="metric-sub">{{ current ? formatInteger(current.wind) + ' km/h · rajada ' + formatInteger(current.gust) + ' km/h' : '--' }}</p>
    </article>
    <article class="info-card">
      <p class="metric-label">Última sincronização</p>
      <p class="info-card-value">{{ syncLabel }}</p>
      <p class="metric-sub">{{ stats.municipalities }} municípios · {{ stats.satellites }} satélites</p>
    </article>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { compass16, formatDistance, formatInteger, formatNumber } from '../lib/format.js'

const props = defineProps({
  stats: { type: Object, default: () => ({ count: 0, nearest: null, maxFrp: null, municipalities: 0, satellites: 0 }) },
  fireRisk: { type: Object, default: null },
  current: { type: Object, default: () => ({}) },
  downwindDirection: { type: Number, default: 0 },
  lastSync: { type: [Date, String], default: null }
})

const syncLabel = computed(() => {
  if (!props.lastSync) return '--:--'
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(props.lastSync))
  } catch (err) {
    return '--:--'
  }
})
</script>
