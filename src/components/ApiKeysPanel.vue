<template>
  <transition name="toast">
    <div v-if="open" class="keys-backdrop" role="presentation" @click.self="emit('close')">
      <section class="panel keys-panel" role="dialog" aria-modal="true" aria-labelledby="titulo-chaves">
        <header class="panel-header">
          <div>
            <p class="eyebrow">Configuração local</p>
            <h2 id="titulo-chaves" class="panel-title">Fontes e chaves de API</h2>
          </div>
          <button type="button" class="btn btn-icon" aria-label="Fechar painel de fontes" @click="emit('close')">
            <svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg>
          </button>
        </header>

        <div class="keys-body">
          <p class="keys-note">
            As chaves ficam somente neste navegador. Em uma aplicação 100% frontend elas aparecem nas URLs das camadas, por isso use chaves restritas e não as compartilhe.
          </p>

          <form @submit.prevent="salvar">
            <label class="field-label" for="chave-firms">NASA FIRMS MAP_KEY</label>
            <input id="chave-firms" v-model="localFirms" class="field-input" type="password" autocomplete="off" placeholder="MAP_KEY do FIRMS" />
            <p class="keys-hint">
              Camada WMS opcional de focos de calor.
              <a href="https://firms.modaps.eosdis.nasa.gov/map/" target="_blank" rel="noopener noreferrer">Obter MAP_KEY</a>
            </p>

            <div class="keys-actions">
              <button type="submit" class="btn btn-primary">Salvar chave</button>
              <button type="button" class="btn" :disabled="!localFirms" @click="limparFirms">Limpar FIRMS</button>
              <button type="button" class="btn btn-ghost" @click="emit('close')">Fechar</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </transition>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  firmsKey: { type: String, default: '' }
})

const emit = defineEmits(['close', 'update:firmsKey'])

const localFirms = ref(props.firmsKey)

watch(() => props.open, (open) => {
  if (open) localFirms.value = props.firmsKey
})

function salvar() {
  emit('update:firmsKey', localFirms.value.trim())
  emit('close')
}

function limparFirms() {
  localFirms.value = ''
  emit('update:firmsKey', '')
}
</script>
