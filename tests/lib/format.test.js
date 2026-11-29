import { describe, expect, it } from 'vitest'
import {
  clamp,
  numeric,
  formatNumber,
  formatInteger,
  formatDistance,
  formatCoordinate,
  dms,
  compass16,
  stateToUF,
  escapeHtml,
} from '../../src/lib/format.js'

describe('clamp', () => {
  it('limita valores fora do intervalo e preserva valores dentro dele', () => {
    expect(clamp(15, 0, 10)).toBe(10)
    expect(clamp(-5, 0, 10)).toBe(0)
    expect(clamp(4, 0, 10)).toBe(4)
    expect(clamp(0, 5, 10)).toBe(5)
  })
})

describe('numeric', () => {
  it('converte strings numéricas e mantém zeros', () => {
    expect(numeric('41.83')).toBe(41.83)
    expect(numeric('')).toBe(0)
    expect(numeric(null, 0)).toBe(0)
  })

  it('devolve null ou fallback para valores não numéricos', () => {
    expect(numeric('abc')).toBeNull()
    expect(numeric('abc', 7)).toBe(7)
  })
})

describe('formatNumber', () => {
  it('usa vírgula decimal e ponto de milhar em pt-BR com um dígito por padrão', () => {
    expect(formatNumber(41.83, 1)).toBe('41,8')
    expect(formatNumber(41.83)).toBe('41,8')
    expect(formatNumber(0, 0)).toBe('0')
  })

  it('respeita a quantidade de dígitos informada', () => {
    expect(formatNumber(1234.5, 2)).toBe('1.234,50')
  })

  it('devolve -- para entrada não numérica', () => {
    expect(formatNumber('NaN')).toBe('--')
  })
})

describe('formatInteger', () => {
  it('arredonda e agrupa milhares em pt-BR', () => {
    expect(formatInteger(1234.6)).toBe('1.235')
    expect(formatInteger(1234.4)).toBe('1.234')
    expect(formatInteger(0)).toBe('0')
  })

  it('devolve -- para entrada não numérica', () => {
    expect(formatInteger('x')).toBe('--')
  })
})

describe('formatDistance', () => {
  it('mantém uma casa decimal abaixo de 10 km e arredonda acima disso', () => {
    expect(formatDistance(8.4)).toBe('8,4 km')
    expect(formatDistance(9.96)).toBe('10,0 km')
    expect(formatDistance(10)).toBe('10 km')
    expect(formatDistance(1234.6)).toBe('1.235 km')
  })

  it('devolve -- para entrada não numérica', () => {
    expect(formatDistance('bad')).toBe('--')
  })
})

describe('formatCoordinate', () => {
  it('fixa cinco casas decimais com sinal', () => {
    expect(formatCoordinate(-22.22111)).toBe('-22.22111')
    expect(formatCoordinate(0)).toBe('0.00000')
  })

  it('devolve -- para entrada não numérica', () => {
    expect(formatCoordinate('x')).toBe('--')
  })
})

describe('dms', () => {
  it('converte latitude e longitude para graus, minutos, segundos e hemisfério', () => {
    expect(dms(-22.22111, 'lat')).toBe('22°13\'16"S')
    expect(dms(54.80556, 'lon')).toBe('54°48\'20"E')
    expect(dms(0, 'lat')).toBe('0°00\'00"N')
  })

  it('transporta segundos e minutos quando arredondam para 60', () => {
    expect(dms(-23.99999, 'lat')).toBe('24°00\'00"S')
  })

  it('devolve -- para entrada não numérica', () => {
    expect(dms('x', 'lat')).toBe('--')
  })
})

describe('compass16', () => {
  it('mapeia rumos para 16 pontos cardeais', () => {
    expect(compass16(0)).toBe('N')
    expect(compass16(52)).toBe('NE')
    expect(compass16(90)).toBe('E')
    expect(compass16(180)).toBe('S')
    expect(compass16(340)).toBe('NNO')
  })

  it('normaliza ângulos negativos, acima de 360 e inválidos', () => {
    expect(compass16(350)).toBe('N')
    expect(compass16(360)).toBe('N')
    expect(compass16(-10)).toBe('N')
    expect(compass16('x')).toBe('N')
  })
})

describe('stateToUF', () => {
  it('traduz estados brasileiros para siglas', () => {
    expect(stateToUF('Mato Grosso do Sul')).toBe('MS')
    expect(stateToUF('Bahia')).toBe('BA')
    expect(stateToUF('Distrito Federal')).toBe('DF')
  })

  it('devolve string vazia para estado desconhecido', () => {
    expect(stateToUF('Desconhecido')).toBe('')
  })
})

describe('escapeHtml', () => {
  it('escapa os cinco caracteres especiais', () => {
    expect(escapeHtml('<a href="x">&\'y\'</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#039;y&#039;&lt;/a&gt;')
  })

  it('transforma nulo, indefinido e números em string segura', () => {
    expect(escapeHtml(null)).toBe('')
    expect(escapeHtml(undefined)).toBe('')
    expect(escapeHtml(42)).toBe('42')
  })
})
