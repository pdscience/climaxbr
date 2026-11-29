import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRiskNotifications } from '../../src/composables/useRiskNotifications.js'
import { ALERT_STATE_KEY, evaluateAlerts } from '../../src/lib/riskAlerts.js'

const T0 = new Date('2026-11-28T12:00:00Z')
const MINUTE = 60000

function at(minutes) {
  return new Date(T0.getTime() + minutes * MINUTE)
}

function module(id, label, level) {
  return { id, label, level }
}

describe('evaluateAlerts — transição e throttle', () => {
  it('notifica qualquer módulo que entra em crítico e respeita 30 min', () => {
    const first = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'critico')],
      state: {},
      now: T0,
      previousLevels: {}
    })
    expect(first.notifications).toHaveLength(1)
    expect(first.notifications[0]).toEqual({ id: 'smoke', label: 'Fumaça', level: 'critico' })

    const again = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'critico')],
      state: first.state,
      now: at(10),
      previousLevels: first.previousLevels
    })
    expect(again.notifications).toHaveLength(0)
  })

  it('notifica segundo módulo entrando em alto no mesmo tick', () => {
    const result = evaluateAlerts({
      modules: [
        module('smoke', 'Fumaça', 'critico'),
        module('fire', 'Queimadas', 'alto')
      ],
      state: {},
      now: T0,
      previousLevels: {}
    })

    expect(result.notifications).toEqual([
      { id: 'smoke', label: 'Fumaça', level: 'critico' },
      { id: 'fire', label: 'Queimadas', level: 'alto' }
    ])
  })

  it('notifica escalada de alto para crítico com chave de throttle distinta', () => {
    const first = evaluateAlerts({
      modules: [module('fire', 'Queimadas', 'alto')],
      state: {},
      now: T0,
      previousLevels: {}
    })
    const escalated = evaluateAlerts({
      modules: [module('fire', 'Queimadas', 'critico')],
      state: first.state,
      now: at(2),
      previousLevels: first.previousLevels
    })
    const repeated = evaluateAlerts({
      modules: [module('fire', 'Queimadas', 'critico')],
      state: escalated.state,
      now: at(3),
      previousLevels: escalated.previousLevels
    })

    expect(first.notifications.map((item) => item.level)).toEqual(['alto'])
    expect(escalated.notifications.map((item) => item.level)).toEqual(['critico'])
    expect(repeated.notifications).toHaveLength(0)
    expect(Object.keys(escalated.state)).toEqual(['fire:alto', 'fire:critico'])
  })

  it('queda para baixo atualiza previousLevels sem notificar e permite nova entrada', () => {
    const initiated = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'critico')],
      state: {},
      now: T0,
      previousLevels: {}
    })
    const dropped = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'baixo')],
      state: initiated.state,
      now: at(1),
      previousLevels: initiated.previousLevels
    })
    const reentered = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'alto')],
      state: dropped.state,
      now: at(2),
      previousLevels: dropped.previousLevels
    })

    expect(dropped.notifications).toHaveLength(0)
    expect(dropped.previousLevels).toEqual({ smoke: 'baixo' })
    expect(dropped.state).toEqual(initiated.state)
    expect(reentered.notifications).toEqual([{ id: 'smoke', label: 'Fumaça', level: 'alto' }])
  })

  it('nunca notifica baixo ou moderado, inclusive em mudança entre eles', () => {
    const initial = evaluateAlerts({
      modules: [module('fire', 'Queimadas', 'baixo'), module('flood', 'Alagamento', 'moderado')],
      state: {},
      now: T0,
      previousLevels: {}
    })
    const changed = evaluateAlerts({
      modules: [module('fire', 'Queimadas', 'moderado'), module('flood', 'Alagamento', 'baixo')],
      state: initial.state,
      now: at(1),
      previousLevels: initial.previousLevels
    })

    expect(initial.notifications).toEqual([])
    expect(changed.notifications).toEqual([])
    expect(changed.previousLevels).toEqual({ fire: 'moderado', flood: 'baixo' })
    expect(changed.state).toEqual({})
  })

  it('dispara exatamente aos 30 min e bloqueia antes disso', () => {
    const first = evaluateAlerts({
      modules: [module('wind', 'Ventos fortes', 'critico')],
      state: {},
      now: T0,
      previousLevels: {}
    })
    const before = evaluateAlerts({
      modules: [module('wind', 'Ventos fortes', 'critico')],
      state: first.state,
      now: at(29),
      previousLevels: first.previousLevels
    })
    const dropped = evaluateAlerts({
      modules: [module('wind', 'Ventos fortes', 'baixo')],
      state: first.state,
      now: at(29),
      previousLevels: first.previousLevels
    })
    const earlyReentry = evaluateAlerts({
      modules: [module('wind', 'Ventos fortes', 'critico')],
      state: dropped.state,
      now: at(29),
      previousLevels: dropped.previousLevels
    })
    const boundary = evaluateAlerts({
      modules: [module('wind', 'Ventos fortes', 'critico')],
      state: dropped.state,
      now: at(30),
      previousLevels: dropped.previousLevels
    })

    expect(before.notifications).toHaveLength(0)
    expect(earlyReentry.notifications).toHaveLength(0)
    expect(boundary.notifications).toHaveLength(1)
    expect(boundary.state['wind:critico']).toBe(at(30).toISOString())
  })

  it('não muta as entradas e preserva chaves alheias', () => {
    const state = { 'flood:alto': '2026-11-28T09:00:00.000Z' }
    const previousLevels = { flood: 'moderado' }
    const modules = [module('fire', 'Queimadas', 'alto')]
    const snapshot = JSON.stringify({ state, previousLevels, modules })

    const result = evaluateAlerts({ modules, state, now: T0, previousLevels })

    expect(JSON.stringify({ state, previousLevels, modules })).toBe(snapshot)
    expect(result.state).not.toBe(state)
    expect(result.previousLevels).not.toBe(previousLevels)
    expect(result.state).toEqual({
      'flood:alto': '2026-11-28T09:00:00.000Z',
      'fire:alto': T0.toISOString()
    })
    expect(result.previousLevels).toEqual({ flood: 'moderado', fire: 'alto' })
  })
})

describe('evaluateAlerts — estado inválido do localStorage', () => {
  const invalids = [
    null,
    undefined,
    '{"smoke:critico":"2026-11-28T12:00:00.000Z"}',
    42,
    [],
    { 'smoke:critico': 'não é data' },
    { 'smoke:critico': 123 },
    { 'smoke:critico': null }
  ]

  it.each(invalids)('trata %j como estado vazio', (state) => {
    const result = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'critico')],
      state,
      now: T0,
      previousLevels: {}
    })

    expect(result.notifications).toHaveLength(1)
    expect(result.state).toEqual({ 'smoke:critico': T0.toISOString() })
  })

  it('descarta entradas corrompidas e preserva as válidas', () => {
    const result = evaluateAlerts({
      modules: [module('smoke', 'Fumaça', 'critico')],
      state: {
        'fire:alto': T0.toISOString(),
        'flood:critico': 'quebrado',
        'heat:alto': null
      },
      now: T0,
      previousLevels: {}
    })

    expect(result.state).toEqual({
      'fire:alto': T0.toISOString(),
      'smoke:critico': T0.toISOString()
    })
  })
})

describe('useRiskNotifications — permissão e entrega', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('usa a chave de estado fixada', () => {
    expect(ALERT_STATE_KEY).toBe('climaxbr:alert-state:v1')
  })

  it('reporta unsupported sem lançar quando a API não existe', async () => {
    vi.stubGlobal('Notification', undefined)
    const { requestPermission, handleRisks } = useRiskNotifications({
      getState: () => ({}),
      setState: () => {},
      notify: vi.fn()
    })

    await expect(requestPermission()).resolves.toBe('unsupported')
    expect(() => handleRisks([module('smoke', 'Fumaça', 'critico')], T0)).not.toThrow()
  })

  it('pede permissão quando disponível e não pede quando negada', async () => {
    const Native = vi.fn(function Notification() {})
    Native.permission = 'default'
    Native.requestPermission = vi.fn().mockResolvedValue('granted')
    vi.stubGlobal('Notification', Native)
    const { requestPermission } = useRiskNotifications({ getState: () => ({}), setState: () => {} })

    await expect(requestPermission()).resolves.toBe('granted')
    expect(Native.requestPermission).toHaveBeenCalledTimes(1)

    Native.permission = 'denied'
    await expect(requestPermission()).resolves.toBe('denied')
    expect(Native.requestPermission).toHaveBeenCalledTimes(1)
  })

  it('persiste estado, respeita throttle e entrega texto pt-BR ao notify injetado', () => {
    const getState = vi.fn(() => ({ 'smoke:critico': T0.toISOString() }))
    const setState = vi.fn()
    const notify = vi.fn()
    const { handleRisks } = useRiskNotifications({ getState, setState, notify })

    const throttled = handleRisks([module('smoke', 'Fumaça', 'critico')], at(10))
    expect(throttled).toEqual([])
    expect(notify).not.toHaveBeenCalled()

    const dropped = handleRisks([module('smoke', 'Fumaça', 'baixo')], at(20))
    expect(dropped).toEqual([])
    expect(notify).not.toHaveBeenCalled()

    const fired = handleRisks([
      module('smoke', 'Fumaça', 'critico'),
      module('fire', 'Queimadas', 'alto')
    ], at(40))

    expect(fired.map((item) => item.id)).toEqual(['smoke', 'fire'])
    expect(getState).toHaveBeenCalledTimes(3)
    expect(setState).toHaveBeenCalledTimes(3)
    expect(setState).toHaveBeenLastCalledWith({
      'smoke:critico': at(40).toISOString(),
      'fire:alto': at(40).toISOString()
    })
    expect(notify).toHaveBeenCalledTimes(2)
    expect(notify.mock.calls[0][0]).toEqual({
      id: 'smoke',
      label: 'Fumaça',
      level: 'critico',
      title: 'ClimaxBR — Risco CRÍTICO: Fumaça',
      body: 'O módulo Fumaça entrou em risco CRÍTICO. Acompanhe a sala de situação do ClimaxBR e adote as ações preventivas.'
    })
    expect(notify.mock.calls[1][0].title).toBe('ClimaxBR — Risco ALTO: Queimadas')
  })

  it('cria Notification nativa quando permitido e não cria sem permissão', () => {
    const Native = vi.fn(function Notification(title, options) {
      this.title = title
      this.options = options
    })
    Native.permission = 'granted'
    Native.requestPermission = vi.fn().mockResolvedValue('granted')
    vi.stubGlobal('Notification', Native)
    const { handleRisks } = useRiskNotifications({ getState: () => ({}), setState: vi.fn() })

    handleRisks([module('heat', 'Onda de calor', 'alto')], T0)

    expect(Native).toHaveBeenCalledTimes(1)
    expect(Native).toHaveBeenCalledWith('ClimaxBR — Risco ALTO: Onda de calor', {
      body: 'O módulo Onda de calor entrou em risco ALTO. Acompanhe a sala de situação do ClimaxBR e adote as ações preventivas.'
    })

    Native.mockClear()
    Native.permission = 'denied'
    handleRisks([module('heat', 'Onda de calor', 'critico')], at(1))
    expect(Native).not.toHaveBeenCalled()
  })
})
