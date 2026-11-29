import { describe, expect, it } from 'vitest'
import {
  toRadians,
  toDegrees,
  haversineKm,
  bearingBetween,
  destinationPoint,
  buildCone,
} from '../../src/lib/geo.js'

describe('toRadians / toDegrees', () => {
  it('converte entre graus e radianos', () => {
    expect(toRadians(180)).toBeCloseTo(Math.PI, 15)
    expect(toRadians(0)).toBe(0)
    expect(toDegrees(Math.PI)).toBe(180)
    expect(toDegrees(0)).toBe(0)
  })
})

describe('haversineKm', () => {
  it('mede a distância entre Dourados e Campo Grande', () => {
    const km = haversineKm(-22.22111, -54.80556, -20.4697, -54.6201)
    expect(km).toBeCloseTo(196, 0)
    expect(km).toBeCloseTo(195.69298014280574, 10)
  })

  it('devolve zero para pontos iguais', () => {
    expect(haversineKm(0, 0, 0, 0)).toBe(0)
    expect(haversineKm(-22.22111, -54.80556, -22.22111, -54.80556)).toBe(0)
  })
})

describe('bearingBetween', () => {
  it('calcula o rumo de Dourados a Campo Grande', () => {
    expect(bearingBetween(-22.22111, -54.80556, -20.4697, -54.6201)).toBeCloseTo(5.666728924049551, 10)
  })

  it('devolve rumos cardeais para deslocamentos simples', () => {
    expect(bearingBetween(0, 0, 1, 0)).toBe(0)
    expect(bearingBetween(0, 0, 0, 1)).toBe(90)
    expect(bearingBetween(-22.22111, -54.80556, -22.22111, -54.80556)).toBe(0)
  })
})

describe('destinationPoint', () => {
  it('projeta um ponto a 100 km para leste', () => {
    const point = destinationPoint(-22.22111, -54.80556, 90, 100)
    expect(point.lat).toBeCloseTo(-22.218226774440158, 10)
    expect(point.lon).toBeCloseTo(-53.83410313271378, 10)
  })

  it('projeta um ponto a 10 km para norte', () => {
    const point = destinationPoint(-22.22111, -54.80556, 0, 10)
    expect(point.lat).toBeCloseTo(-22.131177963627543, 10)
    expect(point.lon).toBeCloseTo(-54.805560000000014, 10)
  })

  it('normaliza a longitude ao cruzar o meridiano 180', () => {
    const point = destinationPoint(0, 179, 90, 1000)
    expect(point.lat).toBeCloseTo(0, 10)
    expect(point.lon).toBeCloseTo(-172.00679636275459, 10)
  })
})

describe('buildCone', () => {
  it('gera o cone com o centro nas extremidades e 5 pontos para 2 passos', () => {
    const cone = buildCone(-22.22111, -54.80556, 9, 50, 20, 2)
    expect(cone).toHaveLength(7)
    expect(cone[0]).toEqual([-22.22111, -54.80556])
    expect(cone[6]).toEqual([-22.22111, -54.80556])
    expect(cone[1][0]).toBeCloseTo(-21.779685344471986, 10)
    expect(cone[1][1]).toBeCloseTo(-54.89795365998833, 10)
    expect(cone[2][0]).toBeCloseTo(-21.771518086105097, 10)
    expect(cone[2][1]).toBeCloseTo(-54.81401033113599, 10)
    expect(cone[3][0]).toBeCloseTo(-21.776968407767384, 10)
    expect(cone[3][1]).toBeCloseTo(-54.72981264405462, 10)
    expect(cone[4][0]).toBeCloseTo(-21.795872232184323, 10)
    expect(cone[4][1]).toBeCloseTo(-54.647895235058456, 10)
    expect(cone[5][0]).toBeCloseTo(-21.82766033728105, 10)
    expect(cone[5][1]).toBeCloseTo(-54.57072595582139, 10)
  })

  it('gera 39 pontos com o padrão de 18 passos', () => {
    const cone = buildCone(0, 0, 0, 10, 10)
    expect(cone).toHaveLength(39)
    expect(cone[0]).toEqual([0, 0])
    expect(cone[19]).toEqual([0.08993203637245381, 0])
    expect(cone[38]).toEqual([0, 0])
  })
})
