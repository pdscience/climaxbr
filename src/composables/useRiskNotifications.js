import { RISK_META } from '../lib/constants.js'
import { evaluateAlerts } from '../lib/riskAlerts.js'

function browserNotify({ title, body }) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return null
  return new Notification(title, { body })
}

export function useRiskNotifications({ getState = () => ({}), setState = () => {}, notify = browserNotify } = {}) {
  let previousLevels = {}

  async function requestPermission() {
    if (typeof Notification === 'undefined') return 'unsupported'
    if (Notification.permission === 'denied') return 'denied'
    try {
      return await Notification.requestPermission()
    } catch {
      return 'denied'
    }
  }

  function handleRisks(risks, now = new Date()) {
    const result = evaluateAlerts({
      modules: Array.isArray(risks) ? risks : [],
      state: getState(),
      now,
      previousLevels
    })

    previousLevels = result.previousLevels
    setState(result.state)

    result.notifications.forEach((alert) => {
      const short = (RISK_META[alert.level] || {}).short || alert.level.toUpperCase()
      const title = 'ClimaxBR — Risco ' + short + ': ' + alert.label
      const body = 'O módulo ' + alert.label + ' entrou em risco ' + short + '. Acompanhe a sala de situação do ClimaxBR e adote as ações preventivas.'
      notify({ ...alert, title, body })
    })

    return result.notifications
  }

  return { requestPermission, handleRisks }
}
