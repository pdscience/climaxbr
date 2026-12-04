<template>
  <nav class="app-nav" aria-label="Navegação principal">
    <div class="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
      <a
        href="#/"
        class="app-nav-link"
        :class="{ 'is-active': current === 'dashboard' }"
        :aria-current="current === 'dashboard' ? 'page' : undefined"
      >
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-shield"/></svg>
        <span>Sala de Situação</span>
      </a>
      <a
        href="#/mapas"
        class="app-nav-link"
        :class="{ 'is-active': current === 'maps' }"
        :aria-current="current === 'maps' ? 'page' : undefined"
      >
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-globe"/></svg>
        <span>Mapas Meteorológicos</span>
      </a>
      <a
        href="#/focos"
        class="app-nav-link"
        :class="{ 'is-active': current === 'fire' }"
        :aria-current="current === 'fire' ? 'page' : undefined"
      >
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-flame"/></svg>
        <span>Focos de Calor</span>
      </a>
      <button type="button" class="btn btn-ghost app-nav-sources" @click="emit('open-sources')">
        <svg class="icon icon-sm" aria-hidden="true"><use href="#i-database"/></svg>
        <span>Fontes / Chaves</span>
      </button>
    </div>
  </nav>
</template>

<script setup>
defineProps({
  current: { type: String, default: 'dashboard' }
})

const emit = defineEmits(['open-sources'])
</script>
