import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearRiskHistory,
  readRiskHistory,
  saveRiskSnapshot
} from '../../src/lib/riskHistory.js'

const LOCATION = { lat: -22.22111, lon: -54.80556 }
const OTHER_LOCATION = { lat: -20.5, lon: -54.6 }
const KEY = 'climaxbr:risk-history:v1:-22.221:-54.806'
const OTHER_KEY = 'climaxbr:risk-history:v1:-20.500:-54.600'

const SCORES = { fire: 10, flood: 20, storm: 30, heat: 40, wind: 50, drought: 60, smoke: 70 }
const risks = Object.entries(SCORES).map(([id, score]) => ({
  id,
  score,
  level: 'moderado',
  label: id
}))

function makeStorage(entries = {}) {
  const data = { ...entries }
  return {
    data,
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value) },
    removeItem: (key) => { delete data[key] }
  }
}

function snapshot(at, scores = SCORES) {
  return { at, scores }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('histórico local de risco', () => {
  it('guarda um snapshot com os sete scores na chave da coordenada arredondada', () => {
    const storage = makeStorage()

    saveRiskSnapshot(LOCATION, risks, new Date('2026-11-28T12:00:00Z'), storage)

    expect(Object.keys(storage.data)).toEqual([KEY])
    expect(JSON.parse(storage.data[KEY])).toEqual([
      snapshot('2026-11-28T12:00:00.000Z')
    ])
  })

  it('usa a mesma chave para coordenadas que diferem apenas após a terceira casa decimal', () => {
    const storage = makeStorage()
    const now = new Date('2026-11-28T12:00:00Z')

    saveRiskSnapshot(LOCATION, risks, now, storage)
    saveRiskSnapshot({ lat: -22.2214, lon: -54.80551 }, risks, now, storage)

    expect(Object.keys(storage.data)).toEqual([KEY])
    expect(JSON.parse(storage.data[KEY])).toHaveLength(2)
  })

  it('mantém histórico por coordenada e poda registros antigos', () => {
    const storage = makeStorage()
    const now = new Date('2026-11-28T12:00:00Z')
    saveRiskSnapshot(LOCATION, risks, now, storage)
    saveRiskSnapshot(OTHER_LOCATION, risks, now, storage)

    expect(Object.keys(storage.data)).toHaveLength(2)
    expect(readRiskHistory(LOCATION, new Date('2026-12-10T00:00:00Z'), storage)).toEqual([])
  })

  it('mantém o registro com exatamente sete dias de idade', () => {
    const storage = makeStorage({ [KEY]: JSON.stringify([snapshot('2026-11-28T12:00:00.000Z')]) })

    expect(readRiskHistory(LOCATION, new Date('2026-12-05T12:00:00Z'), storage)).toEqual([
      snapshot('2026-11-28T12:00:00.000Z')
    ])
  })

  it('descarta registros mais antigos que sete dias', () => {
    const storage = makeStorage({
      [KEY]: JSON.stringify([
        snapshot('2026-11-28T11:59:59.999Z'),
        snapshot('2026-11-28T12:00:00.000Z')
      ])
    })

    expect(readRiskHistory(LOCATION, new Date('2026-12-05T12:00:00Z'), storage)).toEqual([
      snapshot('2026-11-28T12:00:00.000Z')
    ])
  })

  it('poda registros antigos do armazenamento ao salvar novo snapshot', () => {
    const storage = makeStorage()

    saveRiskSnapshot(LOCATION, risks, new Date('2026-11-28T12:00:00Z'), storage)
    saveRiskSnapshot(LOCATION, risks, new Date('2026-12-10T12:00:00Z'), storage)

    expect(JSON.parse(storage.data[KEY])).toEqual([
      snapshot('2026-12-10T12:00:00.000Z')
    ])
  })

  it('limita o histórico a 700 registros, preservando os mais recentes', () => {
    const storage = makeStorage()
    const start = Date.parse('2026-11-28T00:00:00Z')

    for (let index = 0; index < 705; index += 1) {
      saveRiskSnapshot(LOCATION, risks, new Date(start + index * 60_000), storage)
    }

    const history = readRiskHistory(LOCATION, new Date(start + 705 * 60_000), storage)
    expect(history).toHaveLength(700)
    expect(history[0].at).toBe(new Date(start + 5 * 60_000).toISOString())
    expect(history[699].at).toBe(new Date(start + 704 * 60_000).toISOString())
  })

  it('ordena as entradas por at antes de retornar', () => {
    const storage = makeStorage({
      [KEY]: JSON.stringify([
        snapshot('2026-11-28T14:00:00.000Z'),
        snapshot('2026-11-28T12:00:00.000Z'),
        snapshot('2026-11-28T13:00:00.000Z')
      ])
    })

    expect(readRiskHistory(LOCATION, new Date('2026-11-29T00:00:00Z'), storage)).toEqual([
      snapshot('2026-11-28T12:00:00.000Z'),
      snapshot('2026-11-28T13:00:00.000Z'),
      snapshot('2026-11-28T14:00:00.000Z')
    ])
  })

  it('devolve uma lista vazia para JSON corrompido ou entradas inválidas', () => {
    const invalid = [
      '{',
      '{}',
      'null',
      JSON.stringify([null]),
      JSON.stringify([{ at: 'data-invalida', scores: SCORES }])
    ]
    const now = new Date('2026-11-29T00:00:00Z')

    invalid.forEach((value) => {
      const storage = makeStorage({ [KEY]: value })
      expect(readRiskHistory(LOCATION, now, storage)).toEqual([])
    })
  })

  it('ignora entradas malformadas sem descartar as válidas', () => {
    const storage = makeStorage({
      [KEY]: JSON.stringify([
        null,
        snapshot('2026-11-28T12:00:00.000Z'),
        { at: 'data-invalida', scores: SCORES },
        { at: '2026-11-28T13:00:00.000Z' }
      ])
    })

    expect(readRiskHistory(LOCATION, new Date('2026-11-29T00:00:00Z'), storage)).toEqual([
      snapshot('2026-11-28T12:00:00.000Z')
    ])
  })

  it('remove apenas o histórico da coordenada informada', () => {
    const storage = makeStorage()
    const now = new Date('2026-11-28T12:00:00Z')
    saveRiskSnapshot(LOCATION, risks, now, storage)
    saveRiskSnapshot(OTHER_LOCATION, risks, now, storage)

    clearRiskHistory(LOCATION, storage)

    expect(Object.keys(storage.data)).toEqual([OTHER_KEY])
    expect(readRiskHistory(LOCATION, now, storage)).toEqual([])
    expect(readRiskHistory(OTHER_LOCATION, now, storage)).toHaveLength(1)
  })

  it('usa o localStorage global quando nenhum storage é injetado', () => {
    const storage = makeStorage()
    vi.stubGlobal('localStorage', storage)
    const now = new Date('2026-11-28T12:00:00Z')

    saveRiskSnapshot(LOCATION, risks, now)

    expect(JSON.parse(storage.data[KEY])).toEqual([snapshot('2026-11-28T12:00:00.000Z')])
    expect(readRiskHistory(LOCATION, now)).toHaveLength(1)
  })
})
