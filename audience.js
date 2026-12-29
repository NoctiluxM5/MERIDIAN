// Optional, per-document measurements. No dependency from the flight renderer.
;(() => {
  'use strict'
  const site = document.currentScript?.dataset.websiteId
  const domains = ['meridian.moe', 'www.meridian.moe']
  if (location.protocol !== 'https:' || !domains.includes(location.hostname) ||
      navigator.doNotTrack === '1' || navigator.globalPrivacyControl ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(site)) return

  const stage = document.getElementById('stage')
  const brand = document.getElementById('brand')
  const flight = ['instrument', 'quantum', 'lens', 'system', 'horizon']
  const sent = new Set()
  const backlog = []
  let next = 0, dwell, started = false, ready = false
  let tail = Promise.resolve()

  // Keep only the referring origin. Never forward query strings or fragments.
  let referrer = ''
  try {
    const from = new URL(document.referrer)
    if (/^https?:$/.test(from.protocol) && !domains.includes(from.hostname)) referrer = from.origin
  } catch {}
  let viewed = false
  window.meridianBeforeSend = (type, payload) => {
    if (type !== 'event') return false
    // Also protect against an older cached tracker auto-sending a pageview.
    if (!payload.name) {
      if (viewed) return false
      viewed = true
    }
    return {...payload, url: '/', referrer}
  }

  // One entry and at most one of each milestone per page, even after replay.
  // Wait for the pageview before sending events to keep the session together.
  function send(name) {
    if (!ready) { backlog.push(name); return }
    tail = tail.then(() => name ? window.umami.track(name) : window.umami.track())
      .catch(() => {})
  }
  function once(name) {
    if (document.hidden || sent.has(name)) return
    sent.add(name)
    send(name)
  }
  function start() {
    if (started || document.hidden) return
    started = true
    send()
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://cloud.umami.is/script.js'
    script.referrerPolicy = 'no-referrer'
    Object.assign(script.dataset, {
      websiteId: site, domains: domains.join(','), autoPageview: 'false',
      excludeSearch: 'true', excludeHash: 'true', doNotTrack: 'true',
      beforeSend: 'meridianBeforeSend'
    })
    script.onload = () => {
      if (typeof window.umami?.track !== 'function') return
      ready = true
      backlog.splice(0).forEach(name => send(name))
    }
    document.head.append(script)
  }

  // Only an uninterrupted, visible stop counts. Frame rate, scroll direction
  // and reduced-motion mode do not affect the clock.
  function observeScene() {
    clearTimeout(dwell)
    if (document.hidden) return
    start()
    const scene = stage.dataset.scene
    if (!flight.includes(scene)) return
    dwell = setTimeout(() => {
      if (document.hidden || stage.dataset.scene !== scene) return
      if (scene !== 'instrument') once('scene-' + scene)
      if (scene === flight[next] && ++next === flight.length) once('flight-complete')
    }, 360)
  }
  new MutationObserver(observeScene).observe(stage, {attributeFilter: ['data-scene']})
  new MutationObserver(() => {
    if (brand.getAttribute('aria-expanded') === 'true') once('meridia-open')
  }).observe(brand, {attributeFilter: ['aria-expanded']})
  const download = document.querySelector('a.download')
  download.addEventListener('click', () => once('download-click'), {passive: true})
  download.addEventListener('auxclick', e => {
    if (e.button === 1) once('download-click')
  }, {passive: true})
  document.addEventListener('visibilitychange', observeScene)
  window.addEventListener('pagehide', () => clearTimeout(dwell))
  window.addEventListener('pageshow', e => { if (e.persisted) observeScene() })
  observeScene()
})()
