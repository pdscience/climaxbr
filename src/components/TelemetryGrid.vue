<template>
  <section v-if="current" class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Telemetria meteorológica">
    <article class="panel telemetry-card">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="icon-box amber"><svg class="icon" aria-hidden="true"><use href="#i-thermometer"/></svg></div>
          <div>
            <p class="metric-label">Temperatura do ar</p>
            <p class="mt-0.5 mono text-[8px] uppercase tracking-[.08em] text-slate-600">Bulbo seco / 2 m</p>
          </div>
        </div>
        <span class="metric-chip warn">72h</span>
      </div>
      <div class="mt-4 flex items-end justify-between gap-3">
        <div>
          <div class="metric-value tabular">{{ formatNumber(current.temp, 1) }}<span class="metric-unit">°C</span></div>
          <p class="metric-sub">Sensação <b class="metric-normal">{{ formatNumber(current.apparent, 1) }} °C</b> &bull; Máx. 72h <b class="metric-max">{{ formatNumber(max72.maxTemp, 1) }} °C</b></p>
        </div>
        <div class="text-right">
          <span class="metric-chip" :class="current.temp >= 35 ? 'danger' : (current.temp >= 30 ? 'warn' : '')">{{ current.temp >= 35 ? 'Calor extremo' : (current.temp >= 30 ? 'Calor intenso' : 'Atenção térmica') }}</span>
        </div>
      </div>
      <div class="mt-auto pt-3">
        <svg class="sparkline" viewBox="0 0 160 38" preserveAspectRatio="none" aria-hidden="true">
          <line class="spark-grid" x1="0" y1="9" x2="160" y2="9"></line>
          <line class="spark-grid" x1="0" y1="27" x2="160" y2="27"></line>
          <polygon class="spark-area" :points="sparkTemp.area" fill="#f59e0b"></polygon>
          <polyline :points="sparkTemp.points" stroke="#fbbf24"></polyline>
        </svg>
        <div class="mt-1 flex items-center justify-between mono text-[7px] uppercase tracking-[.08em] text-slate-600">
          <span>Próximas 24h</span>
          <span>{{ current.description }}</span>
        </div>
      </div>
    </article>

    <article class="panel telemetry-card">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="icon-box cyan"><svg class="icon" aria-hidden="true"><use href="#i-droplet"/></svg></div>
          <div>
            <p class="metric-label">Umidade relativa</p>
            <p class="mt-0.5 mono text-[8px] uppercase tracking-[.08em] text-slate-600">Massa de ar / 2 m</p>
          </div>
        </div>
        <span class="metric-chip" :class="current.humidity < 30 ? 'danger' : (current.humidity <= 45 ? 'warn' : '')">{{ humidityStatus }}</span>
      </div>
      <div class="mt-4 flex items-end justify-between gap-3">
        <div>
          <div class="metric-value tabular" :class="humidityValueClass">{{ formatInteger(current.humidity) }}<span class="metric-unit">%</span></div>
          <p class="metric-sub">Mín. 72h <b class="metric-min">{{ formatInteger(max72.minHumidity) }} %</b> &bull; Precip. <b class="metric-normal">{{ formatNumber(current.precip, 1) }} mm</b></p>
        </div>
        <div class="text-right">
          <span class="metric-chip" :class="current.humidity < 30 ? 'danger' : (current.humidity <= 45 ? 'warn' : '')">{{ current.humidity < 30 ? 'Déficit crítico' : (current.humidity <= 45 ? 'Ar seco' : 'Dentro da faixa') }}</span>
        </div>
      </div>
      <div class="mt-auto pt-3">
        <svg class="sparkline" viewBox="0 0 160 38" preserveAspectRatio="none" aria-hidden="true">
          <line class="spark-grid" x1="0" y1="9" x2="160" y2="9"></line>
          <line class="spark-grid" x1="0" y1="27" x2="160" y2="27"></line>
          <polygon class="spark-area" :points="sparkHumidity.area" fill="#22d3ee"></polygon>
          <polyline :points="sparkHumidity.points" stroke="#67e8f9"></polyline>
        </svg>
        <div class="mt-1 flex items-center justify-between mono text-[7px] uppercase tracking-[.08em] text-slate-600">
          <span>Próximas 24h</span>
          <span>{{ current.humidity < 30 ? 'RISCO DE FOGO EM VEGETAÇÃO SECA' : 'MONITORAR TENDÊNCIA' }}</span>
        </div>
      </div>
    </article>

    <article class="panel telemetry-card">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="icon-box"><svg class="icon" aria-hidden="true"><use href="#i-wind"/></svg></div>
          <div>
            <p class="metric-label">Vento de superfície</p>
            <p class="mt-0.5 mono text-[8px] uppercase tracking-[.08em] text-slate-600">Rajada e direção</p>
          </div>
        </div>
        <span class="metric-chip" :class="current.gust >= 30 ? 'danger' : (current.gust >= 15 ? 'warn' : '')">{{ current.gust >= 30 ? 'Vento forte' : 'Atenção' }}</span>
      </div>
      <div class="mt-3 flex items-center justify-between gap-3">
        <div>
          <div class="wind-gust tabular">{{ formatInteger(current.gust) }} <small>km/h rajada</small></div>
          <p class="metric-sub">Sustentado <b class="metric-normal">{{ formatNumber(current.wind, 1) }} km/h</b></p>
          <p class="metric-sub text-amber-300/80">De {{ cardinal(current.windDir) }} ({{ Math.round(current.windDir) }}°) &bull; pluma para <b>{{ cardinal(downwindDirection) }} ({{ Math.round(downwindDirection) }}°)</b></p>
        </div>
        <div class="wind-dial" aria-hidden="true">
          <span class="cardinal n">N</span><span class="cardinal e">E</span><span class="cardinal s">S</span><span class="cardinal w">O</span>
          <div class="wind-needle" :style="{ transform: 'rotate(' + downwindDirection + 'deg)' }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"></path><path d="m6.5 10.5 5.5-5.5 5.5 5.5"></path></svg>
          </div>
        </div>
      </div>
      <div class="mt-auto pt-2">
        <svg class="sparkline" viewBox="0 0 160 38" preserveAspectRatio="none" aria-hidden="true">
          <line class="spark-grid" x1="0" y1="9" x2="160" y2="9"></line>
          <line class="spark-grid" x1="0" y1="27" x2="160" y2="27"></line>
          <polygon class="spark-area" :points="sparkGust.area" fill="#a3e635"></polygon>
          <polyline :points="sparkGust.points" stroke="#bef264"></polyline>
        </svg>
        <div class="mt-1 flex items-center justify-between mono text-[7px] uppercase tracking-[.08em] text-slate-600">
          <span>Rajada máx. 72h</span>
          <span class="text-slate-400"><b class="metric-max">{{ formatInteger(max72.maxGust) }}</b> km/h</span>
        </div>
      </div>
    </article>

    <article class="panel telemetry-card risk-surface" :class="'risk-' + fireRisk.level + (fireRisk.level === 'critico' ? ' risk-critical' : '')">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="icon-box red"><svg class="icon" aria-hidden="true"><use href="#i-gauge"/></svg></div>
          <div>
            <p class="metric-label">Índice de risco</p>
            <p class="mt-0.5 mono text-[8px] uppercase tracking-[.08em] text-slate-600">Regra 30-30-30</p>
          </div>
        </div>
        <span class="risk-badge"><span class="risk-dot"></span>{{ fireRisk.meta.label }}</span>
      </div>
      <div class="mt-3 flex items-center justify-between gap-3">
        <div>
          <div class="font-display text-[26px] font-extrabold leading-none text-slate-100">{{ fireRisk.meta.short }}</div>
          <p class="metric-sub">Critérios 30-30-30 <b class="metric-normal">{{ fireRisk.extremeCount }}/3</b></p>
          <p class="metric-sub">Vento efetivo <b class="metric-normal">{{ formatInteger(fireRisk.effectiveWind) }} km/h</b> (maior valor entre sustentado e rajada)</p>
          <p class="metric-sub text-amber-200/80">Contexto {{ activeRisk ? activeRisk.label : 'monitoramento' }}: {{ contextLine }}</p>
        </div>
        <div class="risk-gauge">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle class="ring-bg" cx="40" cy="40" r="33"></circle>
            <circle class="ring-value" cx="40" cy="40" r="33" :stroke-dasharray="gaugeCircumference" :stroke-dashoffset="gaugeOffset"></circle>
          </svg>
          <div class="gauge-text"><span class="gauge-score">{{ fireRisk.score }}</span><span class="gauge-caption">ÍNDICE</span></div>
        </div>
      </div>
      <div class="mt-auto flex flex-wrap gap-1.5 pt-3">
        <span class="criteria-chip" :class="{ 'is-on': fireRisk.criteria.temp }"><span class="check">{{ fireRisk.criteria.temp ? '●' : '○' }}</span>T &ge; 30°C</span>
        <span class="criteria-chip" :class="{ 'is-on': fireRisk.criteria.humidity }"><span class="check">{{ fireRisk.criteria.humidity ? '●' : '○' }}</span>UR &le; 30%</span>
        <span class="criteria-chip" :class="{ 'is-on': fireRisk.criteria.wind }"><span class="check">{{ fireRisk.criteria.wind ? '●' : '○' }}</span>V &ge; 30 km/h</span>
      </div>
    </article>
  </section>

  <section v-else class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Carregando telemetria">
    <div v-for="n in 4" :key="'skeleton-' + n" class="panel telemetry-card">
      <div class="flex items-center justify-between">
        <div class="skeleton h-8 w-28"></div>
        <div class="skeleton h-4 w-14"></div>
      </div>
      <div class="skeleton mt-6 h-11 w-2/3"></div>
      <div class="skeleton mt-4 h-3 w-full"></div>
      <div class="skeleton mt-2 h-3 w-4/5"></div>
      <div class="skeleton mt-auto h-8 w-full"></div>
    </div>
  </section>
</template>

<script setup>
import { compass16, formatInteger, formatNumber } from '../lib/format.js'

defineProps({
  current: { type: Object, default: null },
  downwindDirection: { type: Number, default: 0 },
  max72: { type: Object, default: () => ({ maxTemp: null, minHumidity: null, maxGust: null, maxWind: null }) },
  sparkTemp: { type: Object, default: () => ({ points: '', area: '' }) },
  sparkHumidity: { type: Object, default: () => ({ points: '', area: '' }) },
  sparkGust: { type: Object, default: () => ({ points: '', area: '' }) },
  humidityStatus: { type: String, default: '--' },
  humidityValueClass: { type: String, default: '' },
  fireRisk: { type: Object, default: null },
  gaugeCircumference: { type: Number, default: 2 * Math.PI * 33 },
  gaugeOffset: { type: Number, default: 2 * Math.PI * 33 },
  activeRisk: { type: Object, default: null },
  contextLine: { type: String, default: '' }
})

function cardinal(degrees) {
  return compass16(degrees)
}
</script>
