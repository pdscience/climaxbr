export const MONITOR_RADIUS_KM = 60

export const DEFAULT_LOCATION = {
  name: 'Dourados',
  uf: 'MS',
  state: 'Mato Grosso do Sul',
  lat: -22.22111,
  lon: -54.80556,
  timezone: 'America/Campo_Grande',
  population: 264017
}

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'
export const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'
export const INPE_WFS_URL = 'https://terrabrasilis.dpi.inpe.br/queimadas/geoserver/wfs'
export const INPE_LAYER = 'dados_abertos:focos_48h_br_todosats'
export const CACHE_PREFIX = 'sentinela-fogo:weather:v1:'

export const UF_BY_STATE = {
  'Acre': 'AC', 'Alagoas': 'AL', 'Amapá': 'AP', 'Amazonas': 'AM', 'Bahia': 'BA',
  'Ceará': 'CE', 'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO',
  'Maranhão': 'MA', 'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG',
  'Pará': 'PA', 'Paraíba': 'PB', 'Paraná': 'PR', 'Pernambuco': 'PE', 'Piauí': 'PI',
  'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS',
  'Rondônia': 'RO', 'Roraima': 'RR', 'Santa Catarina': 'SC', 'São Paulo': 'SP',
  'Sergipe': 'SE', 'Tocantins': 'TO'
}

export const RISK_META = {
  baixo: { level: 'baixo', label: 'RISCO BAIXO', short: 'BAIXO', css: 'risk-baixo', color: '#34d399' },
  moderado: { level: 'moderado', label: 'RISCO MODERADO', short: 'MODERADO', css: 'risk-moderado', color: '#fbbf24' },
  alto: { level: 'alto', label: 'RISCO ALTO', short: 'ALTO', css: 'risk-alto', color: '#fb923c' },
  critico: { level: 'critico', label: 'CRÍTICO / EXTREMO', short: 'CRÍTICO', css: 'risk-critico', color: '#f87171' }
}
