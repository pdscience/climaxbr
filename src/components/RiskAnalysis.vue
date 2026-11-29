<template>
  <section class="panel analysis-panel xl:col-span-5" aria-labelledby="parecer-tatico">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Análise preventiva assistida</p>
        <h2 id="parecer-tatico" class="panel-title">Parecer tático preventivo</h2>
      </div>
      <span class="pill amber"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-shield"/></svg>SCI</span>
    </header>
    <div class="analysis-tabs" role="tablist" aria-label="Conteúdo do parecer">
      <button type="button" class="analysis-tab" :class="{ 'is-active': activeTab === 'full' }" role="tab" :aria-selected="activeTab === 'full'" @click="emit('update:activeTab', 'full')">Boletim completo</button>
      <button type="button" class="analysis-tab" :class="{ 'is-active': activeTab === 'dispatch' }" role="tab" :aria-selected="activeTab === 'dispatch'" @click="emit('update:activeTab', 'dispatch')">Despacho rádio / WhatsApp</button>
    </div>
    <div class="analysis-scroll" role="tabpanel">
      <div v-if="activeRisk" class="px-4 pt-4">
        <div class="flex flex-wrap items-center gap-2">
          <span class="risk-badge" :class="activeRisk.meta.css"><span class="risk-dot"></span>{{ activeRisk.meta.label }}</span>
          <span class="mono text-[8px] font-bold uppercase tracking-[.1em] text-slate-500">{{ activeRisk.label }} &bull; Índice {{ activeRisk.score }}/100</span>
        </div>
        <p v-for="(paragraph, index) in activeRisk.narrative" :key="index" class="mt-2 text-[10px] leading-relaxed text-slate-400">{{ paragraph }}</p>
        <div class="mt-3 flex flex-wrap gap-1.5">
          <span v-for="row in rows" :key="row.label" class="criteria-chip" :class="{ 'is-on': row.on }">
            <span class="check">{{ row.on ? '●' : '○' }}</span>{{ row.label }}: <b>{{ row.value }}</b>
          </span>
        </div>
      </div>
      <pre v-if="activeTab === 'full'" class="bulletin-pre">{{ bulletin.text }}</pre>
      <pre v-else class="bulletin-pre">{{ bulletin.dispatch }}</pre>
    </div>
    <div class="analysis-actions">
      <button type="button" class="btn btn-primary" @click="emit('copy')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-copy"/></svg>
        {{ copyFeedback || 'Copiar' }}
      </button>
      <button type="button" class="btn" @click="emit('download')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-download"/></svg>
        Exportar .txt
      </button>
      <button type="button" class="btn" @click="emit('export-json')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-database"/></svg>
        Exportar JSON
      </button>
      <button type="button" class="btn btn-ghost" @click="emit('update:activeTab', 'dispatch')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-radio"/></svg>
        Despacho
      </button>
      <span class="auto-note"><span class="status-dot status-online"></span>{{ simulation ? 'Dados simulados' : 'Atualização automática' }}</span>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { criteriaRows } from '../lib/dashboardView.js'

const props = defineProps({
  activeRisk: { type: Object, default: null },
  bulletin: { type: Object, required: true },
  activeTab: { type: String, default: 'full' },
  simulation: { type: Boolean, default: false },
  copyFeedback: { type: String, default: '' }
})

const emit = defineEmits(['update:activeTab', 'copy', 'download', 'export-json'])

const rows = computed(() => criteriaRows(props.activeRisk))
</script>
