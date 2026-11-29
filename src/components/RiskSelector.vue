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
          <span class="tabular risk-option-score">{{ risk.score }}</span>
          <span class="mono text-[8px] uppercase tracking-[.08em] text-slate-600">Índice / 100</span>
        </span>
      </button>
      <div v-if="!risks.length" class="risk-option-loading mono text-[9px] uppercase tracking-[.1em] text-slate-500">
        Aguardando telemetria para avaliar os fenômenos
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  risks: { type: Array, default: () => [] },
  activeRiskId: { type: String, default: 'fire' }
})

const emit = defineEmits(['select'])
</script>
