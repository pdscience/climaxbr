<template>
  <div class="map-legend-new" :aria-label="legend.title">
    <p class="legend-new-title">{{ legend.title }}</p>
    <div class="legend-gradient" :style="{ background: legend.gradient }"></div>
    <div class="legend-scale">
      <span v-for="label in legend.labels" :key="label">{{ label }}</span>
    </div>
    <p class="legend-new-note">{{ legend.note }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  layer: { type: String, default: 'rain' },
  source: { type: String, default: 'rainviewer' }
})

const LEGENDS = {
  'rain:rainviewer': {
    title: 'Radar — RainViewer',
    gradient: 'linear-gradient(90deg, #22d3ee 0%, #34d399 35%, #fbbf24 65%, #a855f7 100%)',
    labels: ['fraca', 'moderada', 'forte', 'extrema'],
    note: 'Radar das últimas 2 horas + previsão de 30 min quando disponível; quadros de 10 em 10 minutos.'
  },
  'heat:open-meteo': {
    title: 'Calor — Open-Meteo',
    gradient: 'linear-gradient(90deg, #3b82f6 0%, #22d3ee 35%, #fbbf24 65%, #b91c1c 100%)',
    labels: ['-10 °C', '10 °C', '20 °C', '40 °C'],
    note: 'Heatmap interpolado a partir da grade Open-Meteo.'
  },
  'wind:open-meteo': {
    title: 'Vento — Open-Meteo',
    gradient: 'linear-gradient(90deg, #38bdf8 0%, #34d399 35%, #fbbf24 65%, #ef4444 100%)',
    labels: ['0 km/h', '20 km/h', '40 km/h', '80+ km/h'],
    note: 'Setas apontam para baixo do vento; números em km/h.'
  }
}

const legend = computed(() => LEGENDS[props.layer + ':' + props.source] || LEGENDS['rain:rainviewer'])
</script>
