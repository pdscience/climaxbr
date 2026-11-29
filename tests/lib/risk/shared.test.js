import { describe, expect, it } from 'vitest'
import { RISK_META } from '../../../src/lib/constants.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from '../../../src/lib/risk/shared.js'

describe('levelFromCriteria', () => {
  it('eleva para crítico com três critérios, mesmo sem atenção', () => {
    expect(levelFromCriteria(3, false)).toBe('critico')
    expect(levelFromCriteria(3, true)).toBe('critico')
  })

  it('classifica dois critérios como alto', () => {
    expect(levelFromCriteria(2, false)).toBe('alto')
    expect(levelFromCriteria(2, true)).toBe('alto')
  })

  it('usa a banda de atenção para classificar menos de dois critérios', () => {
    expect(levelFromCriteria(1, true)).toBe('moderado')
    expect(levelFromCriteria(0, true)).toBe('moderado')
    expect(levelFromCriteria(1, false)).toBe('baixo')
    expect(levelFromCriteria(0, false)).toBe('baixo')
  })
})

describe('clampScoreByLevel', () => {
  it('limita a banda moderada a 39–64', () => {
    expect(clampScoreByLevel(70, 'moderado')).toBe(64)
    expect(clampScoreByLevel(20, 'moderado')).toBe(39)
  })

  it('limita a banda baixa a 0–38 e a alta a 65–89', () => {
    expect(clampScoreByLevel(50, 'baixo')).toBe(38)
    expect(clampScoreByLevel(14, 'baixo')).toBe(14)
    expect(clampScoreByLevel(60, 'alto')).toBe(65)
    expect(clampScoreByLevel(90, 'alto')).toBe(89)
  })

  it('mantém crítico em 90 ou acima', () => {
    expect(clampScoreByLevel(80, 'critico')).toBe(90)
    expect(clampScoreByLevel(97, 'critico')).toBe(97)
  })
})

describe('levelMeta', () => {
  it('devolve os metadados compartilhados de cada nível', () => {
    expect(levelMeta('critico')).toBe(RISK_META.critico)
    expect(levelMeta('baixo')).toBe(RISK_META.baixo)
    expect(levelMeta('inexistente')).toBeUndefined()
  })
})

const weather = {
  current: { time: '2026-11-28T12:00' },
  hourly: [
    { time: '2026-11-28T10:00', temp: 45, precip: 99 },
    { time: '2026-11-28T12:00', temp: 31, precip: 5 },
    { time: '2026-11-28T13:00', temp: 38, precip: 12 },
    { time: '2026-11-28T14:00', temp: 36, precip: 4 }
  ]
}

describe('peekHour', () => {
  it('devolve o horário futuro com maior valor segundo o picker', () => {
    expect(peekHour(weather, (hour) => hour.temp)).toBe('2026-11-28T13:00')
    expect(peekHour(weather, (hour) => hour.precip)).toBe('2026-11-28T13:00')
  })

  it('ignora horas cujo picker não fornece valor numérico', () => {
    const picker = (hour) => (hour.time === '2026-11-28T13:00' ? null : hour.temp)
    expect(peekHour(weather, picker)).toBe('2026-11-28T14:00')
  })

  it('devolve null quando não há horas futuras', () => {
    expect(peekHour(null, (hour) => hour.temp)).toBe(null)
    expect(peekHour({}, (hour) => hour.temp)).toBe(null)
    expect(peekHour({ current: { time: '2026-11-28T12:00' }, hourly: [] }, (hour) => hour.temp)).toBe(null)
  })
})
