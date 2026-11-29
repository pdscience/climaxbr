<template>
  <section class="panel risk-selector mt-4" aria-labelledby="seletor-fenomenos">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Seletor de fenômenos</p>
        <h2 id="seletor-fenomenos" class="panel-title">Fenômenos monitorados</h2>
      </div>
      <span class="pill amber">{{ risks.length }} ameaças avaliadas</span>
    </header>
    <div class="risk-selector-grid">
      <button
        v-for="risk in risks"
        :key="risk.id"
        type="button"
        class="risk-option risk-surface"
        :class="[risk.meta.css, { 'is-active': risk.id === activeRiskId, 'risk-critical': risk.level === 'critico' }]"
        :aria-pressed="risk.id === activeRiskId"
        @click="emit('select', risk.id)"
      >
        <span class="flex items-center justify-between gap-2">
          <span class="metric-label">{{ risk.label }}</span>
          <span class="risk-badge"><span class="risk-dot"></span>{{ risk.meta.short }}</span>
        </span>
        <span class="flex items-baseline justify-between gap-2">
          <span class="tabular risk-option-score">{{ formatNumber(risk.score, 0) }}</span>
          <span class="mono text-[8px] uppercase tracking-[.08em] text-slate-600">Índice / 100</span>
        </span>
        <span class="risk-trend">
          <svg class="sparkline risk-sparkline" viewBox="0 0 160 38" preserveAspectRatio="none" aria-hidden="true">
            <polygon class="spark-area" :points="trends[risk.id].area" stroke="none"></polygon>
            <polyline :points="trends[risk.id].points" stroke="currentColor"></polyline>
          </svg>
          <span class="mono text-[7px] uppercase tracking-[.08em]">TENDÊNCIA &bull; {{ history.length }} reg.</span>
        </span>
      </button>
      <div v-if="!risks.length" class="risk-option-loading mono text-[9px] uppercase tracking-[.1em] text-slate-500">
        Aguardando telemetria para avaliar os fenômenos
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { sparkline } from '../lib/dashboardView.js'
import { formatNumber } from '../lib/format.js'

const props = defineProps({
  risks: { type: Array, default: () => [] },
  activeRiskId: { type: String, default: 'fire' },
  history: { type: Array, default: () => [] }
})

const emit = defineEmits(['select'])

const trends = computed(() => {
  const result = {}
  props.risks.forEach((risk) => {
    const values = []
    props.history.forEach((entry) => {
      const score = entry && entry.scores ? entry.scores[risk.id] : null
      if (typeof score === 'number' && Number.isFinite(score)) values.push(score)
    })
    result[risk.id] = sparkline(values)
  })
  return result
})
</script>
