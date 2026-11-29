import { ref } from 'vue'

export function clockNow(clock) {
  if (clock && typeof clock.now === 'function') return new Date(clock.now())
  return new Date()
}

export function useClock(clock = globalThis) {
  const provider = clock || globalThis
  const read = () => clockNow(provider)
  const now = ref(read())
  let timer = null

  function tick() {
    now.value = read()
  }

  function start(intervalMs = 1000) {
    if (timer !== null) return
    const set = typeof provider.setInterval === 'function' ? provider.setInterval.bind(provider) : setInterval
    timer = set(tick, intervalMs)
    if (timer && typeof timer.unref === 'function') timer.unref()
  }

  function stop() {
    if (timer === null) return
    const clear = typeof provider.clearInterval === 'function' ? provider.clearInterval.bind(provider) : clearInterval
    clear(timer)
    timer = null
  }

  return { now, tick, start, stop }
}
