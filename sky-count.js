// Only an aggregate count travels back to the sky. This optional script has
// no link to Umami sessions, no API credentials, and no control over flight.
;(() => {
  'use strict'
  if (location.protocol !== 'https:' || !['meridian.moe','www.meridian.moe'].includes(location.hostname)
      || navigator.doNotTrack === '1' || navigator.globalPrivacyControl || window.top !== window) return

  const endpoint = 'https://meridian-starfield.authenticanole3.chatgpt.site/v1/sky'
  const mark = 'meridian.star.v1'
  const cache = mark + '.count'
  const stage = document.getElementById('stage')
  const usable = n => Number.isSafeInteger(n) && n >= 0
  const eligible = () => !document.hidden && !document.prerendering
  let total = -1, arrival = 0, busy = false, timer, failures = 0, lastSync = 0
  let acknowledged = false
  function show(n, pulse) {
    if (!usable(n) || n < total) return
    if (pulse && eligible() && n > total && n > 0) arrival++
    total = n
    window.meridianSkySnapshot = { count: total, arrival }
  }
  // A cached aggregate keeps repeat visits instant even on a slow connection.
  // Only a fresh server acknowledgement or observed increase may light a star.
  try {
    const n = localStorage.getItem(cache)
    if (n !== null && localStorage.getItem(mark) === 'ok') show(Number(n), false)
  } catch {}

  function ticket() {
    if (acknowledged) return ''
    try {
      let value = localStorage.getItem(mark)
      if (value === 'ok') return ''
      if (!value) {
        const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)),
          n => n.toString(16).padStart(2, '0')).join('')
        value = Date.now() + '.' + nonce
        localStorage.setItem(mark, value)
        if (localStorage.getItem(mark) !== value) return ''
      }
      const [started, nonce] = value.split('.')
      // Do not send a stale ticket after the server's deduplication window.
      if (Date.now() - Number(started) > 86400000 || !/^[a-f0-9]{32}$/.test(nonce)) return ''
      return nonce
    } catch { return '' } // If storage is blocked, use the read-only path.
  }

  async function sample() {
    if (!eligible()) return
    const id = ticket()
    const controller = new AbortController()
    const cancel = setTimeout(() => controller.abort(), 5500)
    try {
      const response = await fetch(endpoint, {
        method: id ? 'POST' : 'GET', body: id || undefined,
        mode: 'cors', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', signal: controller.signal
      })
      if (!response.ok) throw Error('sky unavailable')
      const { count, added } = await response.json()
      if (!usable(count) || (id && (typeof added !== 'boolean' || count === 0))) throw Error('no total')
      const pulse = id ? added : lastSync > 0 && Date.now() - lastSync < 30000
      if (id) acknowledged = true
      show(count, pulse)
      try {
        if (id) localStorage.setItem(mark, 'ok')
        if (localStorage.getItem(mark) === 'ok' && localStorage.getItem(cache) !== String(total)) {
          localStorage.setItem(cache, String(total))
        }
      } catch {}
      lastSync = Date.now()
      failures = 0
    } finally { clearTimeout(cancel) }
  }

  const atStart = () => !lastSync || stage.dataset.scene === 'instrument'
  function wake() {
    clearTimeout(timer)
    if (!eligible() || busy || !atStart()) return
    const remaining = lastSync ? Math.max(0, lastSync + 12000 - Date.now()) : 0
    timer = setTimeout(sync, Math.max(remaining, failures ? Math.min(120000,4000*2**failures) : 0))
  }
  async function sync() {
    if (busy || !eligible() || !atStart()) return
    busy = true
    try {
      // Serialize first opens in adjacent tabs. Lost replies reuse one ticket.
      if (!acknowledged && navigator.locks?.request) {
        await navigator.locks.request(mark, sample)
      } else await sample()
    } catch { failures = Math.min(failures + 1, 5) }
    finally { busy = false; wake() }
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('pageshow', wake)
  window.addEventListener('pagehide', () => clearTimeout(timer))
  new MutationObserver(wake).observe(stage, {attributeFilter:['data-scene']})
  wake()
})()
