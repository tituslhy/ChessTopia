import { readdirSync, writeFileSync } from 'node:fs'
const paths = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && d.name !== 'sw.js')
  .map((d) => d.parentPath.replace(/^dist/, '') + '/' + d.name)
writeFileSync(
  'dist/sw.js',
  `
const version='chesstopia-${Date.now()}'
self.addEventListener('install', e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(paths)})).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('chesstopia-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET' && new URL(e.request.url).origin===location.origin)
 e.respondWith(caches.match(e.request.mode==='navigate'?'/index.html':e.request).then(hit=>hit||fetch(e.request)))
})
`,
)
