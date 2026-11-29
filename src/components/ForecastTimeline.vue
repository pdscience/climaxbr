<template>
  <section class="panel mt-4" aria-labelledby="tendencia-72h">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Modelo de tendência</p>
        <h2 id="tendencia-72h" class="panel-title">Janela meteorológica de 72 horas</h2>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-1.5">
        <span class="pill" :class="peakRiskClass">Pico: {{ peakRiskLabel }}</span>
        <span class="pill">{{ forecastTimeline.length }} marcos / 6h</span>
        <span class="pill cyan">Open-Meteo</span>
      </div>
    </header>
    <div v-if="forecastTimeline.length" class="forecast-grid">
      <article v-for="point in forecastTimeline" :key="point.time" class="forecast-cell" :class="'risk-' + point.risk.level">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="forecast-hour">{{ point.hour }}</p>
            <p class="forecast-day">{{ point.weekday }} &bull; {{ point.dateShort }}</p>
          </div>
          <span class="forecast-risk"><span class="risk-dot"></span>{{ point.risk.meta.short }}</span>
        </div>
        <div class="forecast-temp tabular">{{ formatNumber(point.temp, 1) }}<span>°C</span></div>
        <div class="forecast-line"><span>UR</span><b :class="point.humidity < 30 ? 'value-danger' : (point.humidity <= 45 ? 'value-warn' : '')">{{ formatInteger(point.humidity) }}%</b></div>
        <div class="forecast-line"><span>VENTO</span><b>{{ formatInteger(point.gust) }} km/h</b></div>
        <div class="forecast-line"><span>DIR</span><b>{{ cardinal(point.windDir) }} {{ Math.round(point.windDir) }}°</b></div>
      </article>
    </div>
    <div v-else class="flex items-center justify-center gap-2 px-4 py-10 mono text-[9px] uppercase tracking-[.1em] text-slate-500">
      <svg class="icon icon-sm spin" aria-hidden="true"><use href="#i-refresh"/></svg>
      Aguardando série meteorológica de 72 horas
    </div>
  </section>
</template>

<script setup>
import { compass16, formatInteger, formatNumber } from '../lib/format.js'

defineProps({
  forecastTimeline: { type: Array, default: () => [] },
  peakRiskLabel: { type: String, default: '--' },
  peakRiskClass: { type: String, default: '' }
})

function cardinal(degrees) {
  return compass16(degrees)
}
</script>
