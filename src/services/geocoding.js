import { GEOCODING_URL } from '../lib/constants.js'
import { fetchJSON } from './http.js'

export async function fetchGeocoding(query) {
  const params = new URLSearchParams({
    name: query,
    count: '6',
    language: 'pt',
    format: 'json',
    countryCode: 'BR'
  })
  const data = await fetchJSON(GEOCODING_URL + '?' + params.toString(), { timeoutMs: 9000 })
  return Array.isArray(data.results) ? data.results : []
}
