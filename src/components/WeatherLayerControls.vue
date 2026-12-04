<template>
  <div class="weather-controls" role="tablist" aria-label="Camadas meteorológicas">
    <div class="weather-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        class="weather-tab"
        :class="{ 'is-active': layer === tab.id }"
        :aria-selected="layer === tab.id"
        @click="emit('update:layer', tab.id)"
      >
        <svg class="icon icon-sm" aria-hidden="true"><use :href="tab.icon"/></svg>
        <span>{{ tab.label }}</span>
      </button>
    </div>

    <div v-if="layer === 'rain'" class="radar-timeline">
      <button type="button" class="btn btn-icon" :aria-label="playing ? 'Pausar radar' : 'Reproduzir radar'" @click="emit('toggle-play')">
        <svg class="icon" aria-hidden="true"><use :href="playing ? '#i-stop' : '#i-play'"/></svg>
      </button>
      <div class="radar-slider-wrap" style="position: relative; display: flex; flex: 1; align-items: center;">
        <input
          class="radar-slider"
          type="range"
          min="0"
          :max="Math.max(0, frameCount - 1)"
          :value="frameIndex"
          aria-label="Quadro do radar"
          @input="emit('update:frameIndex', Number($event.target.value))"
        />
        <span
          v-if="markerPercent !== null"
          class="mono text-[8px] text-amber-300"
          :style="{ position: 'absolute', left: markerPercent + '%', top: '-10px', transform: 'translateX(-50%)', pointerEvents: 'none' }"
          aria-label="Agora — fim do radar observado"
        >agora</span>
      </div>
      <span class="mono text-[9px] text-slate-500">{{ frameCount }} quadros</span>
      <span v-if="frameCount > pastCount" class="mono text-[9px] text-amber-300/80">inclui previsão +30 min</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { forecastMarkerPercent } from '../lib/radarFrames.js'

const props = defineProps({
  layer: { type: String, default: 'rain' },
  pastCount: { type: Number, default: 0 },
  playing: { type: Boolean, default: false },
  frameIndex: { type: Number, default: 0 },
  frameCount: { type: Number, default: 0 }
})

const emit = defineEmits(['update:layer', 'toggle-play', 'update:frameIndex'])

const markerPercent = computed(() => forecastMarkerPercent(props.pastCount, props.frameCount))

const tabs = [
  { id: 'rain', label: 'Chuva', icon: '#i-droplet' },
  { id: 'heat', label: 'Calor', icon: '#i-thermometer' },
  { id: 'wind', label: 'Vento', icon: '#i-wind' }
]
</script>
