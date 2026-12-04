<template>
  <div class="info-card-grid">
    <template v-if="layer === 'rain'">
      <article class="info-card">
        <p class="metric-label">Chuva agora</p>
        <p class="info-card-value">{{ precipitation(current.precip) }}</p>
        <p class="metric-sub">{{ current.description || 'Condição não informada' }}</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Probabilidade 1h</p>
        <p class="info-card-value">{{ percent(hours[0] && hours[0].probability) }}</p>
        <p class="metric-sub">Próxima hora</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Acumulado 24h</p>
        <p class="info-card-value">{{ precipitation(totalRain) }}</p>
        <p class="metric-sub">Soma das próximas 24 horas</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Pico horário</p>
        <p class="info-card-value">{{ precipitation(peakRain) }}</p>
        <p class="metric-sub">Maior valor em uma hora</p>
      </article>
    </template>

    <template v-else-if="layer === 'heat'">
      <article class="info-card">
        <p class="metric-label">Temperatura</p>
        <p class="info-card-value">{{ celsius(current.temp) }}</p>
        <p class="metric-sub">Leitura atual</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Sensação térmica</p>
        <p class="info-card-value">{{ celsius(current.apparent) }}</p>
        <p class="metric-sub">Índice aparente</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Máxima 24h</p>
        <p class="info-card-value">{{ celsius(maxTemp) }}</p>
        <p class="metric-sub">{{ daily[0] && daily[0].uvMax != null ? 'UV máx. ' + formatNumber(daily[0].uvMax, 1) : 'Tendência horária' }}</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Umidade mín.</p>
        <p class="info-card-value">{{ percent(minHumidity) }}</p>
        <p class="metric-sub">Mínima nas próximas 24h</p>
      </article>
    </template>

    <template v-else>
      <article class="info-card">
        <p class="metric-label">Vento</p>
        <p class="info-card-value">{{ kmh(current.wind) }}</p>
        <p class="metric-sub">Sustentado agora</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Rajada</p>
        <p class="info-card-value">{{ kmh(current.gust) }}</p>
        <p class="metric-sub">Máxima instantânea</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Direção</p>
        <p class="info-card-value">{{ compass16(current.windDir) }}</p>
        <p class="metric-sub">{{ formatInteger(current.windDir) }}°</p>
      </article>
      <article class="info-card">
        <p class="metric-label">Máx. 24h</p>
        <p class="info-card-value">{{ kmh(maxGust) }}</p>
        <p class="metric-sub">Rajada prevista</p>
      </article>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { compass16, formatInteger, formatNumber } from '../lib/format.js'

const props = defineProps({
  layer: { type: String, default: 'rain' },
  current: { type: Object, default: () => ({}) },
  hours: { type: Array, default: () => [] },
  daily: { type: Array, default: () => [] },
  hotspots: { type: Array, default: () => [] }
})

const current = computed(() => props.current || {})
const hours = computed(() => props.hours || [])
const daily = computed(() => props.daily || [])
const totalRain = computed(() => hours.value.reduce((sum, hour) => sum + (Number(hour && hour.precip) || 0), 0))
const peakRain = computed(() => maxOf(hours.value.map((hour) => Number(hour && hour.precip) || 0)))
const maxTemp = computed(() => maxOf(hours.value.map((hour) => Number(hour && hour.temp) || 0)))
const minHumidity = computed(() => {
  const values = hours.value.map((hour) => Number(hour && hour.humidity)).filter(Number.isFinite)
  return values.length ? Math.min(...values) : null
})
const maxGust = computed(() => maxOf(hours.value.map((hour) => Number(hour && hour.gust) || 0)))

function maxOf(values) {
  return values.length ? Math.max(...values) : 0
}

function precipitation(value) {
  return formatNumber(value, 1) + ' mm'
}

function celsius(value) {
  return formatNumber(value, 1) + ' °C'
}

function kmh(value) {
  return formatInteger(value) + ' km/h'
}

function percent(value) {
  return formatInteger(value) + '%'
}
</script>
