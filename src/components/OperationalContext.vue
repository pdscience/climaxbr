<template>
  <section class="panel operational-context mt-4" aria-label="Contexto operacional">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Janela de 30 dias e qualidade do ar</p>
        <h2 class="panel-title">CONTEXTO OPERACIONAL</h2>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="pill" :class="pillClass(anomalyState)">Arquivo: {{ statusLabel(anomalyState) }}</span>
        <span class="pill" :class="pillClass(airState)">Ar: {{ statusLabel(airState) }}</span>
        <span v-if="context.simulated" class="pill red">Simulação</span>
      </div>
    </header>
    <div class="context-grid">
      <article class="context-cell">
        <p class="metric-label">Anomalia térmica</p>
        <p class="context-value tabular">{{ context.tempAnomaly }}</p>
        <p class="context-source">Último dia vs. média de 30 dias &bull; {{ context.anomalySource }}</p>
      </article>
      <article class="context-cell">
        <p class="metric-label">Chuva 30 dias</p>
        <p class="context-value tabular">{{ context.precip30d }}</p>
        <p class="context-source">Precipitação acumulada no arquivo &bull; {{ context.anomalySource }}</p>
      </article>
      <article class="context-cell">
        <p class="metric-label">Dias secos</p>
        <p class="context-value tabular">{{ context.dryDays }}</p>
        <p class="context-source">Dias com menos de 1 mm em 30 dias &bull; {{ context.anomalySource }}</p>
      </article>
      <article class="context-cell">
        <p class="metric-label">PM2.5</p>
        <p class="context-value tabular">{{ context.pm25 }}</p>
        <p class="context-source">Material particulado fino &bull; {{ context.airSource }}</p>
      </article>
      <article class="context-cell">
        <p class="metric-label">PM10</p>
        <p class="context-value tabular">{{ context.pm10 }}</p>
        <p class="context-source">Material particulado inalável &bull; {{ context.airSource }}</p>
      </article>
      <article class="context-cell">
        <p class="metric-label">AQI (EUA)</p>
        <p class="context-value tabular">{{ context.usAqi }}</p>
        <p class="context-source">Índice de qualidade do ar &bull; {{ context.airSource }}</p>
      </article>
    </div>
  </section>
</template>

<script setup>
import { statusLabel } from '../lib/dashboardView.js'

defineProps({
  anomaly: { type: Object, default: null },
  air: { type: Object, default: null },
  airState: { type: String, default: 'loading' },
  anomalyState: { type: String, default: 'loading' },
  context: {
    type: Object,
    default: () => ({
      simulated: false,
      tempAnomaly: '--',
      precip30d: '--',
      dryDays: '--',
      meanTemp: '--',
      pm25: '--',
      pm10: '--',
      usAqi: '--',
      airSource: '--',
      anomalySource: '--'
    })
  }
})

function pillClass(state) {
  if (state === 'online') return 'green'
  if (state === 'loading') return 'amber'
  if (state === 'error') return 'red'
  return ''
}
</script>
