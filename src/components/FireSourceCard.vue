<template>
  <section class="panel fire-source-card">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Fontes de detecção</p>
        <h3 class="panel-title">INPE + NASA FIRMS</h3>
      </div>
      <span class="status-dot" :class="keyConfigured ? 'status-online' : 'status-empty'"></span>
    </header>
    <div class="fire-source-body">
      <div class="fire-source-row">
        <b>INPE / BDQueimadas</b>
        <span>Janela de 48 horas · WFS</span>
        <span class="mono text-[9px] text-amber-200/80">{{ syncLabel }}</span>
      </div>
      <div class="fire-source-row">
        <b>NASA FIRMS</b>
        <span>{{ keyConfigured ? 'Camada WMS VIIRS ativa (opcional)' : 'MAP_KEY não configurada' }}</span>
        <button type="button" class="btn btn-ghost" @click="emit('open-sources')">
          {{ keyConfigured ? 'Alterar chave' : 'Configurar MAP_KEY' }}
        </button>
      </div>
      <p class="fire-source-note">
        A tabela usa exclusivamente o INPE. O FIRMS é raster; a API CSV oficial não libera CORS para este app frontend.
      </p>
      <div class="flex flex-wrap gap-2">
        <a class="btn btn-ghost" href="https://terrabrasilis.dpi.inpe.br/queimadas/bdqueimadas/" target="_blank" rel="noopener noreferrer">Mapa INPE</a>
        <a class="btn btn-ghost" href="https://firms.modaps.eosdis.nasa.gov/map/" target="_blank" rel="noopener noreferrer">Mapa FIRMS</a>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  firmsMapKey: { type: String, default: '' },
  state: { type: String, default: 'loading' },
  lastSync: { type: [Date, String], default: null }
})

const emit = defineEmits(['open-sources'])
const keyConfigured = computed(() => Boolean(props.firmsMapKey))
const syncLabel = computed(() => {
  if (!props.lastSync) return '--:--'
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(new Date(props.lastSync))
  } catch (err) {
    return '--:--'
  }
})
</script>
