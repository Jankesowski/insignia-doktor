// Build: skleja moduły z src/ w jeden samodzielny plik dist/index.html (bez zależności npm).
// Dodatkowo (E4.10) zapisuje pliki PWA: sw.js, manifest.webmanifest i ikony. Są potrzebne tylko,
// gdy dist/ jest serwowany przez http(s) — sam index.html dalej działa otwarty z dysku.
// Użycie: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

export const MODULES = [
  // kolejność ma znaczenie: dane → rdzeń → UI
  'src/data/vehicle.js', 'src/data/problems.js', 'src/data/symptoms.js', 'src/data/dtc.js',
  'src/data/pids.js', 'src/data/obdGuide.js', 'src/data/knowledge.js',
  'src/core/kb.js', 'src/core/engine.js', 'src/core/obdParser.js', 'src/core/obdAnalyzer.js', 'src/core/report.js',
  'src/core/history.js', 'src/core/book.js',
];
const UI = ['src/ui/app.js'];

/* ───────── PNG bez zależności (ikony PWA) ───────── */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// Ikona: żółte tło, grafitowy pierścień (jak znak w nagłówku). Wygładzanie 4×4 próbki na piksel.
export function iconPng(size) {
  const Y = [255, 208, 0], INK = [22, 24, 27], rOut = 0.30, rIn = 0.15, SS = 4;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let ink = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const dx = (x + (sx + 0.5) / SS) / size - 0.5, dy = (y + (sy + 0.5) / SS) / size - 0.5, d = Math.hypot(dx, dy);
        if (d <= rOut && d >= rIn) ink++;
      }
      const a = ink / (SS * SS), o = y * (size * 4 + 1) + 1 + x * 4;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(Y[i] * (1 - a) + INK[i] * a);
      raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

export function pwaFiles(stamp) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#ffd000"/><circle cx="50" cy="50" r="22.5" fill="none" stroke="#16181b" stroke-width="15"/></svg>';
  const manifest = {
    name: 'Insignia Doktor', short_name: 'Insignia Doktor', lang: 'pl',
    description: 'Wstępna diagnostyka Opla Insignii B 2.0 CDTI dla właściciela.',
    start_url: './', scope: './', display: 'standalone', background_color: '#ffffff', theme_color: '#ffd000',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
  const core = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
  const sw = `// Service worker Insignia Doktor — wersja ${stamp}. Generowany przez build.mjs.
const CACHE = 'insignia-doktor-${stamp.replace(/\D/g, '')}';
const CORE = ${JSON.stringify(core)};
const FONTS = /^https:\\/\\/fonts\\.(googleapis|gstatic)\\.com\\//;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('insignia-doktor-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // najpierw sieć (żeby dostać nową wersję), bez sieci — wersja z pamięci
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))));
    return;
  }
  if (url.origin === location.origin || FONTS.test(req.url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); }
      return r;
    })));
  }
});
`;
  return {
    'manifest.webmanifest': JSON.stringify(manifest, null, 2),
    'sw.js': sw,
    'icon.svg': svg,
    'icon-180.png': iconPng(180),
    'icon-192.png': iconPng(192),
    'icon-512.png': iconPng(512),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tpl = readFileSync('src/ui/index.html', 'utf8');
  const css = readFileSync('src/ui/styles.css', 'utf8');
  const samples = {
    dtc: readFileSync('samples/przyklad_kody.txt', 'utf8'),
    log: readFileSync('samples/przyklad_log_torque.csv', 'utf8'),
  };
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const sampleJs = `(function(ID){ID.samples=${JSON.stringify(samples)};})(globalThis.ID=globalThis.ID||{});`;
  const js = [...MODULES, ...UI].map(f => `/* ===== ${f} ===== */\n` + readFileSync(f, 'utf8')).join('\n') + '\n' + sampleJs;
  const html = tpl
    .replace('/*__CSS__*/', () => css)
    .replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'))
    .replace('__BUILD__', stamp);
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/index.html', html);
  for (const [name, data] of Object.entries(pwaFiles(stamp))) writeFileSync('dist/' + name, data);
  console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB (+ pliki PWA: sw.js, manifest, ikony)`);
}
