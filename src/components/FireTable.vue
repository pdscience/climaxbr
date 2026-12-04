<template>
  <section class="panel fire-table-panel" aria-labelledby="tabela-focos">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Inventário georreferenciado</p>
        <h3 id="tabela-focos" class="panel-title">Focos detectados</h3>
      </div>
      <button type="button" class="btn btn-ghost" @click="emit('download')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-download"/></svg>
        Baixar CSV
      </button>
    </header>

    <div v-if="loading" class="fire-table-state">Consultando o serviço WFS do INPE/BDQueimadas...</div>
    <div v-else-if="error" class="fire-table-state text-rose-200" role="alert">
      {{ error }}
      <button type="button" class="btn btn-ghost" @click="emit('retry')">Tentar novamente</button>
    </div>
    <template v-else-if="hotspots.length">
      <div class="fire-table-scroll">
        <table class="fire-table">
          <thead>
            <tr>
              <th scope="col">Distância</th>
              <th scope="col">Setor</th>
              <th scope="col">Município / UF</th>
              <th scope="col">Satélite</th>
              <th scope="col">Detecção</th>
              <th scope="col">Risco</th>
              <th scope="col">FRP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="hotspot in hotspots" :key="hotspot.id">
              <td class="tabular">{{ formatDistance(hotspot.distanceKm) }}</td>
              <td>{{ hotspot.bearingLabel }}</td>
              <td>{{ hotspot.municipality || '--' }}/{{ hotspot.state || '--' }}</td>
              <td>{{ hotspot.satellite || '--' }}</td>
              <td class="tabular">{{ hotspot.detectedAt || '--' }}</td>
              <td class="tabular">{{ hotspot.risk === null ? '--' : formatNumber(hotspot.risk, 2) }}</td>
              <td class="tabular">{{ hotspot.frp === null ? '--' : formatNumber(hotspot.frp, 1) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="map-footer">Exibindo {{ hotspots.length }} focos mais próximos, ordenados por distância.</footer>
    </template>
    <div v-else class="fire-table-state">
      Nenhum foco INPE identificado nas últimas 48 horas dentro do raio selecionado.
    </div>
  </section>
</template>

<script setup>
import { formatDistance, formatNumber } from '../lib/format.js'

defineProps({
  hotspots: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['retry', 'download'])
</script>
