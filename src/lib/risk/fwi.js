import { clamp } from '../format.js'

// Códigos iniciais padrão do sistema canadense (Van Wagner & Pickett, 1985).
export const INITIAL_CODES = Object.freeze({ ffmc: 85, dmc: 6, dc: 15 })

// Sem latitude/mês na assinatura, usa-se a média anual dos fatores de dia (Le)
// e de secagem sazonal (Lf) de 20°S, latitude representativa do Brasil.
const DAY_LENGTH = 9.1
const DRYING_FACTOR = 1.7

function reading(value, fallback) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export function computeFwi(weather = {}) {
  const source = weather || {}
  const temp = clamp(reading(source.tempMax, 0), -50, 60)
  const humidity = clamp(reading(source.humidityMin, 100), 0, 100)
  const wind = Math.max(0, reading(source.windMax, 0))
  const rain = Math.max(0, reading(source.precipSum, 0))

  let moisture = 147.2 * (101 - INITIAL_CODES.ffmc) / (59.5 + INITIAL_CODES.ffmc)
  if (rain > 0.5) {
    const rainFine = rain - 0.5
    let wetMoisture = moisture + 42.5 * rainFine * Math.exp(-100 / (251 - moisture)) * (1 - Math.exp(-6.93 / rainFine))
    if (moisture > 150) wetMoisture += 0.0015 * (moisture - 150) ** 2 * Math.sqrt(rainFine)
    moisture = Math.min(wetMoisture, 250)
  }

  const drying = 0.942 * humidity ** 0.679 + 11 * Math.exp((humidity - 100) / 10) + 0.18 * (21.1 - temp) * (1 - Math.exp(-0.115 * humidity))
  const wetting = 0.618 * humidity ** 0.753 + 10 * Math.exp((humidity - 100) / 10) + 0.18 * (21.1 - temp) * (1 - Math.exp(-0.115 * humidity))
  let fineMoisture
  if (moisture > drying) {
    const ko = 0.424 * (1 - (humidity / 100) ** 1.7) + 0.0694 * Math.sqrt(wind) * (1 - (humidity / 100) ** 8)
    const kd = ko * 0.581 * Math.exp(0.0365 * temp)
    fineMoisture = drying + (moisture - drying) * 10 ** -kd
  } else if (moisture < wetting) {
    const reversedHumidity = (100 - humidity) / 100
    const k1 = 0.424 * (1 - reversedHumidity ** 1.7) + 0.0694 * Math.sqrt(wind) * (1 - reversedHumidity ** 8)
    const kw = k1 * 0.581 * Math.exp(0.0365 * temp)
    fineMoisture = wetting - (wetting - moisture) * 10 ** -kw
  } else {
    fineMoisture = moisture
  }
  const ffmc = 59.5 * (250 - fineMoisture) / (147.2 + fineMoisture)

  let duffMoisture = INITIAL_CODES.dmc
  if (rain > 1.5) {
    const rainDuff = 0.92 * rain - 1.27
    const moistDuff = 20 + Math.exp(5.6348 - duffMoisture / 43.43)
    let b
    if (duffMoisture <= 33) b = 100 / (0.5 + 0.3 * duffMoisture)
    else if (duffMoisture <= 65) b = 14 - 1.3 * Math.log(duffMoisture)
    else b = 6.2 * Math.log(duffMoisture) - 17.2
    const wetDuff = moistDuff + 1000 * rainDuff / (48.77 + b * rainDuff)
    duffMoisture = Math.max(0, 244.72 - 43.43 * Math.log(wetDuff - 20))
  }
  const dmcRate = temp > -1.1 ? 1.894 * (temp + 1.1) * (100 - humidity) * DAY_LENGTH * 1e-6 : 0
  const dmc = Math.max(0, duffMoisture + 100 * dmcRate)

  let droughtMoisture = Math.max(0, INITIAL_CODES.dc)
  if (rain > 2.8) {
    const rainDrought = 0.83 * rain - 1.27
    const qo = 800 * Math.exp(-droughtMoisture / 400)
    const qr = qo + 3.937 * rainDrought
    droughtMoisture = Math.max(0, 400 * Math.log(800 / qr))
  }
  const potentialEvaporation = Math.max(0, DRYING_FACTOR + (temp > -2.8 ? 0.36 * (temp + 2.8) : 0))
  const dc = droughtMoisture + 0.5 * potentialEvaporation

  const spreadFuelMoisture = ffmc > 101 ? 0 : 147.2 * (101 - ffmc) / (59.5 + ffmc)
  const isi = 0.208 * Math.exp(0.05039 * wind) * 91.9 * Math.exp(-0.1386 * spreadFuelMoisture) * (1 + spreadFuelMoisture ** 5.31 / 4.93e7)

  let bui
  if (dmc <= 0.4 * dc) {
    bui = dmc + 0.4 * dc === 0 ? 0 : 0.8 * dmc * dc / (dmc + 0.4 * dc)
  } else {
    bui = dmc - (1 - 0.8 * dc / (dmc + 0.4 * dc)) * (0.92 + (0.0114 * dmc) ** 1.7)
  }
  bui = Math.max(0, bui)

  const fD = bui <= 80 ? 0.626 * bui ** 0.809 + 2 : 1000 / (25 + 108.64 * Math.exp(-0.023 * bui))
  const spreadIndex = 0.1 * isi * fD
  const fwi = spreadIndex > 1 ? Math.exp(2.72 * (0.434 * Math.log(spreadIndex)) ** 0.647) : spreadIndex

  return { fwi, ffmc, dmc, dc, bui, isi }
}
