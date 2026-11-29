export async function fetchJSON(url, options) {
  const opts = options || {}
  const timeoutMs = opts.timeoutMs || 12000
  const controller = new AbortController()
  const timer = setTimeout(function () { controller.abort() }, timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    return await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('tempo limite de resposta excedido')
    throw error
  } finally {
    clearTimeout(timer)
  }
}
