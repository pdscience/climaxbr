<template>
  <section class="panel weather-timeline">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Tendência</p>
        <h3 class="panel-title">{{ title }}</h3>
      </div>
      <span class="mono text-[9px] text-slate-500">24 horas</span>
    </header>
    <div class="weather-timeline-body">
      <svg class="sparkline" viewBox="0 0 160 38" preserveAspectRatio="none" role="img" :aria-label="title">
        <polygon class="spark-area" :points="series.area" :style="{ fill: color }"/>
        <polyline :points="series.points" :style="{ stroke: color }"/>
      </svg>
      <div class="timeline-labels">
        <span>Agora</span>
        <span>+6h</span>
        <span>+12h</span>
        <span>+18h</span>
        <span>+24h</span>
      </div>
      <p class="metric-sub">Mín. <b>{{ formatNumber(min, 1) }}</b> &bull; Máx. <b class="text-amber-300">{{ formatNumber(max, 1) }}</b> {{ unit }}</p>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { sparkline } from '../lib/dashboardView.js'
import { formatNumber } from '../lib/format.js'

const props = defineProps({
  layer: { type: String, default: 'rain' },
  hours: { type: Array, default: () => [] }
})

const config = {
  rain: { title: 'Precipitação horária', unit: 'mm', color: '#38bdf8', key: 'precip' },
  heat: { title: 'Temperatura horária', unit: '°C', color: '#fbbf24', key: 'temp' },
  wind: { title: 'Rajada horária', unit: 'km/h', color: '#34d399', key: 'gust' }
}

const current = computed(() => config[props.layer] || config.rain)
const title = computed(() => current.value.title)
const unit = computed(() => current.value.unit)
const color = computed(() => current.value.color)
const values = computed(() => (props.hours || []).map((hour) => Number(hour[current.value.key]) || 0).slice(0, 24))
const series = computed(() => sparkline(values.value))
const min = computed(() => (values.value.length ? Math.min(...values.value) : 0))
const max = computed(() => (values.value.length ? Math.max(...values.value) : 0))
</script>
