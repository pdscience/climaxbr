import { describe, expect, it } from 'vitest'
import {
  localISOInZone,
  addHoursISO,
  dateFromISO,
  dateShort,
  weekdayShort,
  dateLong,
  formatEmission,
  timezoneOffsetSeconds,
  offsetLabel,
} from '../../src/lib/datetime.js'

const JANUARY = new Date('2024-01-15T12:00:00Z')
const ISO = '2024-01-15T08:00'

describe('localISOInZone', () => {
  it('converte ISO UTC para o horário local de Campo Grande', () => {
    expect(localISOInZone('America/Campo_Grande', JANUARY)).toBe('2024-01-15T08:00')
  })

  it('converte para UTC e usa a zona padrão quando omitida', () => {
    expect(localISOInZone('UTC', JANUARY)).toBe('2024-01-15T12:00')
    expect(localISOInZone(undefined, JANUARY)).toBe('2024-01-15T08:00')
  })

  it('aplica o horário de verão de São Paulo', () => {
    expect(localISOInZone('America/Sao_Paulo', new Date('2024-07-15T12:00:00Z'))).toBe('2024-07-15T09:00')
  })
})

describe('addHoursISO', () => {
  it('soma e subtrai horas preservando os minutos', () => {
    expect(addHoursISO(ISO, 3)).toBe('2024-01-15T11:00')
    expect(addHoursISO(ISO, -5)).toBe('2024-01-15T03:00')
    expect(addHoursISO(ISO, 0)).toBe('2024-01-15T08:00')
  })

  it('atravessa a meia-noite', () => {
    expect(addHoursISO('2024-01-15T23:30', 1)).toBe('2024-01-16T00:30')
  })
})

describe('dateFromISO', () => {
  it('ancora a data ao meio-dia UTC para evitar troca de dia', () => {
    expect(dateFromISO(ISO).toISOString()).toBe('2024-01-15T12:00:00.000Z')
    expect(dateFromISO('2024-01-15').toISOString()).toBe('2024-01-15T12:00:00.000Z')
  })
})

describe('dateShort', () => {
  it('formata dia e mês abreviados em pt-BR', () => {
    expect(dateShort(ISO)).toBe('15 DE JAN')
    expect(dateShort('2024-12-31T23:00')).toBe('31 DE DEZ')
  })

  it('devolve INVALID DATE para entrada inválida, como o legado', () => {
    expect(dateShort('bad')).toBe('INVALID DATE')
  })
})

describe('weekdayShort', () => {
  it('formata o dia da semana abreviado em pt-BR', () => {
    expect(weekdayShort(ISO)).toBe('SEG')
    expect(weekdayShort('2024-12-31T23:00')).toBe('TER')
  })

  it('devolve INVALID DATE para entrada inválida, como o legado', () => {
    expect(weekdayShort('bad')).toBe('INVALID DATE')
  })
})

describe('dateLong', () => {
  it('formata data longa abreviada em pt-BR', () => {
    expect(dateLong(ISO)).toBe('SEG, 15 DE JAN. DE 2024')
    expect(dateLong('2024-12-31T23:00')).toBe('TER, 31 DE DEZ. DE 2024')
  })

  it('devolve string vazia para data sem três componentes', () => {
    expect(dateLong('bad')).toBe('')
  })
})

describe('formatEmission', () => {
  it('converte ISO para dia/mês/ano e hora locais', () => {
    expect(formatEmission(ISO)).toBe('15/01/2024 08:00')
    expect(formatEmission('2024-12-31T23:59')).toBe('31/12/2024 23:59')
  })

  it('devolve -- quando não há emissão', () => {
    expect(formatEmission(null)).toBe('--')
    expect(formatEmission('')).toBe('--')
  })
})

describe('timezoneOffsetSeconds', () => {
  it('devolve o offset de Campo Grande em segundos', () => {
    expect(timezoneOffsetSeconds('America/Campo_Grande', JANUARY)).toBe(-14400)
  })

  it('devolve zero para UTC, horário de verão e zona inválida', () => {
    expect(timezoneOffsetSeconds('UTC', JANUARY)).toBe(0)
    expect(timezoneOffsetSeconds('America/Sao_Paulo', new Date('2024-07-15T12:00:00Z'))).toBe(-10800)
    expect(timezoneOffsetSeconds('Bad/Zone', JANUARY)).toBe(0)
  })
})

describe('offsetLabel', () => {
  it('formata offsets com prefixo UTC, sinal e dois dígitos', () => {
    expect(offsetLabel(-14400)).toBe('UTC-04:00')
    expect(offsetLabel(0)).toBe('UTC+00:00')
    expect(offsetLabel(3600)).toBe('UTC+01:00')
    expect(offsetLabel(-3600)).toBe('UTC-01:00')
  })

  it('trata entradas inválidas como zero', () => {
    expect(offsetLabel('bad')).toBe('UTC+00:00')
  })
})
