import { RISK_META } from '../lib/constants.js'

const SHIELD_PATH = 'M32 10 50 18v12c0 11-7.5 19-18 24-10.5-5-18-13-18-24V18z'
const FLAME_PATH = 'M32 21c7 7 8 13 3 19-1 1.5-2 3-3 5-1-2-2-3.5-3-5-5-6-4-12 3-19z'

function iconFor(color) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#020617"/><path d="' + SHIELD_PATH + '" fill="none" stroke="' + color + '" stroke-width="3"/><path d="' + FLAME_PATH + '" fill="' + color + '"/></svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

export function useBrowserPresence({
  doc = typeof document !== 'undefined' ? document : null,
  baseTitle = 'CLIMAXBR | Sala de Situação'
} = {}) {
  const originalTitle = doc ? doc.title : ''
  const icon = doc ? doc.querySelector('link[rel="icon"]') : null
  const originalIcon = icon ? icon.href : ''
  let flashTimer = null

  function apply(level) {
    if (!doc) return
    const meta = RISK_META[level] || RISK_META.baixo
    doc.title = level === 'baixo' ? baseTitle : '[' + meta.short + '] ' + baseTitle
    if (icon) icon.href = iconFor(meta.color)
  }

  function flash(shell) {
    if (!shell || typeof shell.classList === 'undefined') return
    shell.classList.add('risk-escalated')
    if (flashTimer) clearTimeout(flashTimer)
    flashTimer = setTimeout(() => {
      shell.classList.remove('risk-escalated')
      flashTimer = null
    }, 5000)
  }

  function dispose() {
    if (doc) doc.title = originalTitle
    if (icon) icon.href = originalIcon
    if (flashTimer) clearTimeout(flashTimer)
    flashTimer = null
  }

  return { apply, flash, dispose }
}
