(function (root) {
  'use strict'
  // All records are synthetic. Keep the traffic shape fixed across runs and time zones.
  function generate(format) {
    const json = format === 'jsonl'
    const counts = [4, 7, 5, 9, 6, 8, 11, 7, 9, 5, 7, 8, 12, 10, 14, 9,
      7, 8, 6, 11, 13, 9, 14, 16, 20, 17, 13, 15, 10, 8, 12, 9,
      11, 7, 5, 8, 6, 10, 13, 9, 11, 8, 7, 9, 6, 8, 5, 4]
    const routes = ['/api/products', '/api/orders', '/api/search', '/dashboard', '/api/users', '/assets/main.css',
      '/api/cart', '/checkout', '/health', '/api/inventory', '/pricing', '/docs', '/api/events']
    const agents = ['Mozilla/5.0 Chrome/124.0', 'Mozilla/5.0 Safari/605.1', 'Mozilla/5.0 Firefox/125.0',
      'curl/8.4', 'CatalogBot/1.3', 'StoreMonitor/2.0', 'HTTPie/3.2']
    const refs = ['https://shop.example.com/catalog', 'https://app.example.org/', '-', 'https://docs.example.org/help']
    const clients = ['192.168.1.42', '10.0.0.15', '203.0.113.8', '192.168.1.107',
      ...Array.from({ length: json ? 17 : 32 }, (_, i) => '10.0.2.' + (i + 4))]
    let state = json ? 955 : 428
    function roll(n) {
      state = (state * 16807) % 2147483647
      return state % n
    }
    const lines = []
    counts.forEach((volume, minute) => {
      const n = json ? Math.ceil(volume * .46) : volume
      for (let i = 0; i < n; i++) {
        const ts = Date.UTC(2026, 9, 10, json ? 17 : 13, minute, Math.floor(i * 60 / n))
        const time = new Date(ts).toISOString()
        const chance = roll(100)
        const ip = clients[chance < 18 ? 0 : chance < 31 ? 1 : chance < 41 ? 2 : chance < 49 ? 3 : 4 + roll(clients.length - 4)]
        let path = routes[Math.floor(Math.pow(roll(1000) / 1000, 1.8) * routes.length)]
        const burst = minute >= 21 && minute <= 28
        const draw = roll(100)
        let status = draw < 7 ? 304 : draw < 11 ? 201 : 200
        if (i < ([1, 2, 4, 6, 5, 3, 4, 2][minute - 21] || 0)) {
          status = roll(3) ? 503 : 502
          path = '/api/orders/' + (12430 + roll(70000))
        } else if (draw >= 96) {
          status = roll(4) ? 404 : 429
          path = status === 404 ? (roll(2) ? '/images/item/' + (roll(800) + 30) : '/favicon.ico') : '/api/search'
        } else if (path === '/api/search') path += '?page=' + (1 + roll(8))
        const method = path.startsWith('/api/orders') || path === '/api/cart' ? 'POST' : 'GET'
        const duration_ms = 24 + roll(94) + roll(93) + (status >= 500 ? 410 + roll(850) : burst ? roll(330) : roll(6) ? 0 : roll(425))
        const bytes = status === 304 ? 0 : 126 + roll(7200)
        const ua = agents[roll(10) < 7 ? roll(3) : 3 + roll(4)]
        const referer = refs[roll(refs.length)]
        const stamp = '10/Oct/2026:' + time.slice(11, 19) + ' +0000'
        if (i === 0 && [12, 37, 43].includes(minute) && (!json || minute === 12)) {
          lines.push(json ? '{"time":' : `${ip} - - [${stamp}] "GET /incomplete`)
        }
        lines.push(json
          ? JSON.stringify({ time, method, path, status, duration_ms, bytes, ip, ua, referer })
          : `${ip} - - [${stamp}] "${method} ${path} HTTP/1.1" ${status} ${bytes} "${referer}" "${ua}" rt=${(duration_ms / 1000).toFixed(3)}`)
      }
    })
    return lines.join('\n') + '\n'
  }
  if (typeof module === 'object' && module.exports) module.exports = generate
  else root.sampleLog = generate
})(typeof window === 'undefined' ? globalThis : window)
