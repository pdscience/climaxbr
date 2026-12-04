import { onBeforeUnmount, onMounted, ref } from 'vue'

const HASH_NAMES = {
  '': 'dashboard',
  '/': 'dashboard',
  '/mapas': 'maps',
  '/focos': 'fire'
}

const LAYER_FROM_QUERY = {
  chuva: 'rain',
  calor: 'heat',
  vento: 'wind'
}

const LAYER_TO_QUERY = {
  rain: 'chuva',
  heat: 'calor',
  wind: 'vento'
}

export function parseHash(hash = '') {
  const raw = String(hash || '').replace(/^#/, '')
  const [path, query = ''] = raw.split('?')
  const name = HASH_NAMES[path] || 'dashboard'
  let layer = null
  if (name === 'maps') {
    const params = new URLSearchParams(query)
    layer = LAYER_FROM_QUERY[params.get('layer')] || null
  }
  return { name, layer }
}

export function buildHash(name, query = {}) {
  if (name === 'maps') {
    const layer = LAYER_TO_QUERY[query.layer]
    return layer ? '#/mapas?layer=' + layer : '#/mapas'
  }
  if (name === 'fire') return '#/focos'
  return '#/'
}

export function usePageRoute() {
  const route = ref(parseHash(typeof window !== 'undefined' ? window.location.hash : ''))

  function sync() {
    if (typeof window !== 'undefined') route.value = parseHash(window.location.hash)
  }

  function navigate(name, query) {
    if (typeof window === 'undefined') return
    const hash = buildHash(name, query)
    if (window.location.hash !== hash) window.location.hash = hash
    else sync()
  }

  onMounted(() => {
    if (typeof window !== 'undefined') window.addEventListener('hashchange', sync)
  })

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') window.removeEventListener('hashchange', sync)
  })

  return { route, navigate }
}
