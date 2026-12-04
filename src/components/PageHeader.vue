<template>
  <header class="page-header">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="eyebrow">{{ eyebrow }}</p>
        <h2 class="page-title"><slot name="title" /></h2>
        <p class="page-subtitle"><slot name="subtitle" /></p>
      </div>
      <div class="page-meta"><slot name="meta" /></div>
    </div>
  </header>
</template>

<script setup>
defineProps({
  eyebrow: { type: String, default: 'Monitoramento operacional' }
})
</script>
