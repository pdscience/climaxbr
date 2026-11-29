<template>
  <section class="mt-4 grid gap-4 lg:grid-cols-3" aria-label="Notas operacionais">
    <article class="panel p-4">
      <div class="flex items-center gap-2">
        <svg class="icon icon-sm text-amber-400" aria-hidden="true"><use href="#i-flame"/></svg>
        <h3 class="mono text-[9px] font-bold uppercase tracking-[.12em] text-slate-300">Leitura do cenário</h3>
      </div>
      <p class="mt-2 text-[10px] leading-relaxed text-slate-400">{{ reading }}</p>
    </article>
    <article class="panel p-4">
      <div class="flex items-center gap-2">
        <svg class="icon icon-sm text-cyan-400" aria-hidden="true"><use href="#i-wind"/></svg>
        <h3 class="mono text-[9px] font-bold uppercase tracking-[.12em] text-slate-300">Vetor de propagação</h3>
      </div>
      <p class="mt-2 text-[10px] leading-relaxed text-slate-400">Vento meteorológico de <b class="text-slate-200">{{ cardinal(current ? current.windDir : 0) }} ({{ current ? Math.round(current.windDir) : 0 }}°)</b> desloca a pluma e a frente de fogo para <b class="text-amber-300">{{ cardinal(downwindDirection) }} ({{ Math.round(downwindDirection) }}°)</b>. O cone no mapa representa dispersão estimada, não perímetro de queima.</p>
    </article>
    <article class="panel p-4">
      <div class="flex items-center gap-2">
        <svg class="icon icon-sm text-emerald-400" aria-hidden="true"><use href="#i-database"/></svg>
        <h3 class="mono text-[9px] font-bold uppercase tracking-[.12em] text-slate-300">Governança do dado</h3>
      </div>
      <p class="mt-2 text-[10px] leading-relaxed text-slate-400">Open-Meteo fornece modelo meteorológico horário; INPE/BDQueimadas fornece focos de calor de 48 h. Em indisponibilidade da API governamental, a camada de focos é omitida e o operador pode ativar o cenário de treinamento.</p>
    </article>
  </section>
</template>

<script setup>
import { compass16 } from '../lib/format.js'

defineProps({
  current: { type: Object, default: null },
  downwindDirection: { type: Number, default: 0 },
  reading: { type: String, default: 'Aguardando telemetria para leitura operacional do cenário.' }
})

function cardinal(degrees) {
  return compass16(degrees)
}
</script>
