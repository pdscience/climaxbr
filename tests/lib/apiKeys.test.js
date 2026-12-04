import { beforeEach, describe, expect, it } from 'vitest'
import {
  FIRMS_KEY_STORAGE,
  clearApiKey,
  readApiKey,
  writeApiKey
} from '../../src/lib/apiKeys.js'

let storage
let data

beforeEach(() => {
  data = {}
  storage = {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value) },
    removeItem: (key) => { delete data[key] }
  }
})

describe('chaves de API', () => {
  it('usa nomes de storage estáveis', () => {
    expect(FIRMS_KEY_STORAGE).toBe('climaxbr:firms:mapKey')
  })

  it('devolve string vazia quando a chave não existe', () => {
    expect(readApiKey(storage, FIRMS_KEY_STORAGE)).toBe('')
  })

  it('salva e lê chaves aparadas', () => {
    writeApiKey(storage, FIRMS_KEY_STORAGE, '  map-key  ')
    expect(readApiKey(storage, FIRMS_KEY_STORAGE)).toBe('map-key')
    expect(data[FIRMS_KEY_STORAGE]).toBe('map-key')
  })

  it('limpa a chave', () => {
    writeApiKey(storage, FIRMS_KEY_STORAGE, 'map-key')
    clearApiKey(storage, FIRMS_KEY_STORAGE)
    expect(readApiKey(storage, FIRMS_KEY_STORAGE)).toBe('')
  })

  it('não lança erro quando o storage falha', () => {
    const broken = {
      getItem: () => { throw new Error('acesso negado') },
      setItem: () => { throw new Error('acesso negado') },
      removeItem: () => { throw new Error('acesso negado') }
    }
    expect(readApiKey(broken, FIRMS_KEY_STORAGE)).toBe('')
    expect(() => writeApiKey(broken, FIRMS_KEY_STORAGE, 'abc')).not.toThrow()
    expect(() => clearApiKey(broken, FIRMS_KEY_STORAGE)).not.toThrow()
  })
})
