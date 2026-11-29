<template>
  <header class="border-b border-slate-800/80 bg-slate-950/55 backdrop-blur-xl">
    <div class="mx-auto max-w-[1600px] px-4 py-4 sm:px-6">
      <div class="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="mono text-[8px] font-bold uppercase tracking-[.22em] text-amber-400/90">Defesa Civil &bull; Corpo de Bombeiros Militar</span>
            <span class="pill amber">Sala de Situação</span>
            <span class="pill">SCI</span>
          </div>
          <h1 class="mt-1 font-display text-[26px] font-extrabold uppercase leading-none tracking-[.03em] text-slate-100 sm:text-[30px]">
            CLIMAX<span class="text-amber-400">BR</span>
          </h1>
          <p class="mt-1 mono text-[8px] uppercase tracking-[.17em] text-slate-500">Monitoramento preventivo e alerta de queimadas</p>
        </div>

        <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div class="flex items-stretch divide-x divide-slate-700/70 rounded-lg border border-slate-700/70 bg-slate-950/65 px-1 py-1.5">
            <div class="px-3 py-0.5">
              <div class="flex items-center gap-1.5">
                <svg class="icon icon-sm text-slate-500" aria-hidden="true"><use href="#i-clock"/></svg>
                <span class="mono text-[7px] font-bold uppercase tracking-[.14em] text-slate-500">Hora local</span>
                <span class="pill">{{ utcOffsetLabel }}</span>
              </div>
              <div class="mt-0.5 flex items-baseline gap-2">
                <span class="tabular font-display text-[25px] font-bold leading-none text-slate-100">{{ localClock }}</span>
                <span class="mono text-[8px] uppercase text-slate-500">{{ localDateShort }}</span>
              </div>
            </div>
            <div class="px-3 py-0.5">
              <div class="flex items-center gap-1.5">
                <svg class="icon icon-sm text-cyan-500/80" aria-hidden="true"><use href="#i-globe"/></svg>
                <span class="mono text-[7px] font-bold uppercase tracking-[.14em] text-cyan-600">UTC / Zulu</span>
              </div>
              <div class="mt-0.5 flex items-baseline gap-2">
                <span class="tabular font-display text-[25px] font-bold leading-none text-cyan-200">{{ zuluClock }}</span>
                <span class="mono text-[8px] uppercase text-slate-500">{{ zuluDateShort }}</span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="alertsAvailable"
              type="button"
              class="btn btn-alerts"
              :disabled="alertEnabled"
              :title="alertEnabled ? 'Notificações já ativadas neste navegador' : 'Solicitar permissão de notificações'"
              @click="emit('request-alerts')"
            >
              <svg class="icon icon-sm" aria-hidden="true"><use href="#i-alert"/></svg>
              <span>{{ alertEnabled ? 'Alertas ativos' : 'Ativar alertas' }}</span>
            </button>
            <button type="button" class="btn btn-sim" :class="{ 'is-active': simulation }" @click="emit('toggle-simulation')" :aria-pressed="simulation">
              <svg class="icon icon-sm" aria-hidden="true"><use :href="simulation ? '#i-stop' : '#i-flame'"/></svg>
              <span>{{ simulation ? 'Encerrar simulação' : 'Simular cenário crítico' }}</span>
            </button>
            <button type="button" class="btn btn-icon" :disabled="weatherLoading || inpeLoading" @click="emit('refresh')" title="Sincronizar dados" aria-label="Sincronizar dados">
              <svg class="icon" :class="{ spin: weatherLoading || inpeLoading }" aria-hidden="true"><use href="#i-refresh"/></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="api-strip" aria-label="Status das fontes de dados">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span class="mono text-[8px] font-bold uppercase tracking-[.16em] text-slate-600">Rede de dados</span>
          <div class="api-item" title="Modelo meteorológico Open-Meteo">
            <span class="status-dot" :class="statusDotClass(api.weather.state)"></span>
            <span>Open-Meteo</span>
            <span class="state" :class="api.weather.state">{{ statusLabel(api.weather.state) }}</span>
            <span v-if="dataFreshness.weather" class="text-amber-200/70">{{ dataFreshness.weather }}</span>
            <span v-if="api.weather.latency" class="text-slate-600">{{ api.weather.latency }} ms</span>
            <button v-if="api.weather.state === 'error'" type="button" class="btn btn-ghost" @click="emit('retry-source', 'weather')">Tentar novamente</button>
          </div>
          <div class="api-item" title="Focos de calor INPE/BDQueimadas — janela de 48 horas">
            <span class="status-dot" :class="statusDotClass(api.inpe.state)"></span>
            <span>INPE / BDQueimadas</span>
            <span class="state" :class="api.inpe.state">{{ statusLabel(api.inpe.state) }}</span>
            <span v-if="dataFreshness.inpe" class="text-amber-200/70">{{ dataFreshness.inpe }}</span>
            <span v-if="api.inpe.detail" class="text-slate-600">{{ api.inpe.detail }}</span>
            <button v-if="api.inpe.state === 'error'" type="button" class="btn btn-ghost" @click="emit('retry-source', 'inpe')">Tentar novamente</button>
          </div>
          <div class="api-item" title="Qualidade do ar e arquivo climático de 30 dias">
            <span class="status-dot" :class="statusDotClass(airState)"></span>
            <span>Ar / Arquivo</span>
            <span class="state" :class="airState">{{ statusLabel(airState) }}</span>
            <span v-if="dataFreshness.air" class="text-amber-200/70">ar {{ dataFreshness.air }}</span>
            <button v-if="airState === 'error' || anomalyState === 'error'" type="button" class="btn btn-ghost" @click="emit('retry-source', 'context')">Tentar novamente</button>
          </div>
          <div v-if="simulation" class="api-item">
            <span class="status-dot status-sim"></span>
            <span class="text-rose-300">Cenário simulado ativo</span>
          </div>
        </div>
        <div class="mono text-[8px] uppercase tracking-[.08em] text-slate-600">
          Última sincronização <b class="text-slate-400">{{ lastSyncLabel }}</b>
          <span class="mx-1.5 text-slate-700">|</span>
          {{ localDateLong }}
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { statusDotClass, statusLabel } from '../lib/dashboardView.js'

const props = defineProps({
  localClock: { type: String, default: '' },
  zuluClock: { type: String, default: '' },
  localDateShort: { type: String, default: '' },
  zuluDateShort: { type: String, default: '' },
  localDateLong: { type: String, default: '' },
  lastSyncLabel: { type: String, default: '--:--' },
  utcOffsetLabel: { type: String, default: 'UTC+00:00' },
  simulation: { type: Boolean, default: false },
  weatherLoading: { type: Boolean, default: false },
  inpeLoading: { type: Boolean, default: false },
  api: { type: Object, required: true },
  dataFreshness: { type: Object, default: () => ({}) },
  airState: { type: String, default: 'loading' },
  anomalyState: { type: String, default: 'loading' },
  alertSettings: {
    type: Object,
    default: () => ({ available: false, permission: 'unsupported', denied: false })
  },
  alertEnabled: { type: Boolean, default: false }
})

const emit = defineEmits(['toggle-simulation', 'refresh', 'request-alerts', 'retry-source'])

const alertsAvailable = computed(() => {
  const settings = props.alertSettings
  return Boolean(settings && settings.available && settings.permission !== 'unsupported' && !settings.denied)
})
</script>
