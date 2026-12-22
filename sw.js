// Entreno · service worker: permite abrir la app sin cobertura.
// - La página (y las fotos) se piden primero a internet; si no hay red o tarda más de 4 s, se usa la copia guardada.
//   Así, con conexión siempre ves la última versión publicada.
// - Las librerías (Firebase, gráficas, Excel, fuentes) llevan versión fija en la dirección: se guardan una vez y se sirven del móvil.
// - Los datos de Firebase NO pasan por aquí: los gestiona la propia copia local de Firestore.
const CACHE = 'entreno-v1';
const LIBS = /gstatic\.com\/firebasejs\/|cdnjs\.cloudflare\.com\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\//;
const DATOS = /firestore\.googleapis\.com|identitytoolkit|securetoken|googleapis\.com\/(v1|google\.)/;

// Se guardan al instalar: la página y todas las fotos de ejercicios (si añades fotos nuevas, añádelas aquí y sube CACHE a v2, v3…)
const PRECARGA = [
  'gymlog.html',
  'img/ej/ab_crunch_machine-0.jpg',
  'img/ej/ab_crunch_machine-1.jpg',
  'img/ej/band_assisted_pull-up-0.jpg',
  'img/ej/band_assisted_pull-up-1.jpg',
  'img/ej/barbell_hip_thrust-0.jpg',
  'img/ej/barbell_hip_thrust-1.jpg',
  'img/ej/butterfly-0.jpg',
  'img/ej/butterfly-1.jpg',
  'img/ej/dead_bug-0.jpg',
  'img/ej/dead_bug-1.jpg',
  'img/ej/face_pull-0.jpg',
  'img/ej/face_pull-1.jpg',
  'img/ej/farmers_walk-0.jpg',
  'img/ej/farmers_walk-1.jpg',
  'img/ej/goblet_squat-0.jpg',
  'img/ej/goblet_squat-1.jpg',
  'img/ej/hyperextensions_back_extensions-0.jpg',
  'img/ej/hyperextensions_back_extensions-1.jpg',
  'img/ej/leg_press-0.jpg',
  'img/ej/leg_press-1.jpg',
  'img/ej/leverage_chest_press-0.jpg',
  'img/ej/leverage_chest_press-1.jpg',
  'img/ej/leverage_high_row-0.jpg',
  'img/ej/leverage_high_row-1.jpg',
  'img/ej/leverage_incline_chest_press-0.jpg',
  'img/ej/leverage_incline_chest_press-1.jpg',
  'img/ej/leverage_iso_row-0.jpg',
  'img/ej/leverage_iso_row-1.jpg',
  'img/ej/leverage_shoulder_press-0.jpg',
  'img/ej/leverage_shoulder_press-1.jpg',
  'img/ej/lying_leg_curls-0.jpg',
  'img/ej/lying_leg_curls-1.jpg',
  'img/ej/machine_bicep_curl-0.jpg',
  'img/ej/machine_bicep_curl-1.jpg',
  'img/ej/machine_triceps_extension-0.jpg',
  'img/ej/machine_triceps_extension-1.jpg',
  'img/ej/one-arm_dumbbell_row-0.jpg',
  'img/ej/one-arm_dumbbell_row-1.jpg',
  'img/ej/one-legged_cable_kickback-0.jpg',
  'img/ej/one-legged_cable_kickback-1.jpg',
  'img/ej/pallof_press-0.jpg',
  'img/ej/pallof_press-1.jpg',
  'img/ej/plank-0.jpg',
  'img/ej/plank-1.jpg',
  'img/ej/pullups-0.jpg',
  'img/ej/pullups-1.jpg',
  'img/ej/pushups-0.jpg',
  'img/ej/pushups-1.jpg',
  'img/ej/reverse_machine_flyes-0.jpg',
  'img/ej/reverse_machine_flyes-1.jpg',
  'img/ej/scapular_pull-up-0.jpg',
  'img/ej/scapular_pull-up-1.jpg',
  'img/ej/seated_cable_rows-0.jpg',
  'img/ej/seated_cable_rows-1.jpg',
  'img/ej/seated_leg_curl-0.jpg',
  'img/ej/seated_leg_curl-1.jpg',
  'img/ej/seated_one-arm_cable_pulley_rows-0.jpg',
  'img/ej/seated_one-arm_cable_pulley_rows-1.jpg',
  'img/ej/side_bridge-0.jpg',
  'img/ej/side_bridge-1.jpg',
  'img/ej/side_lateral_raise-0.jpg',
  'img/ej/side_lateral_raise-1.jpg',
  'img/ej/standing_biceps_cable_curl-0.jpg',
  'img/ej/standing_biceps_cable_curl-1.jpg',
  'img/ej/stiff-legged_dumbbell_deadlift-0.jpg',
  'img/ej/stiff-legged_dumbbell_deadlift-1.jpg',
  'img/ej/thigh_abductor-0.jpg',
  'img/ej/thigh_abductor-1.jpg',
  'img/ej/thigh_adductor-0.jpg',
  'img/ej/thigh_adductor-1.jpg',
  'img/ej/triceps_pushdown-0.jpg',
  'img/ej/triceps_pushdown-1.jpg',
  'img/ej/v-bar_pulldown-0.jpg',
  'img/ej/v-bar_pulldown-1.jpg',
  'img/ej/wide-grip_lat_pulldown-0.jpg',
  'img/ej/wide-grip_lat_pulldown-1.jpg',
];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(PRECARGA.map(u => c.add(u).catch(() => {})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const guardar = async (req, res) => { if (res && (res.ok || res.type === 'opaque')) (await caches.open(CACHE)).put(req, res.clone()).catch(() => {}); return res; };
const conLimite = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || DATOS.test(req.url)) return;
  const u = new URL(req.url), propia = u.origin === self.location.origin;
  if (LIBS.test(req.url)) {
    e.respondWith(caches.match(req).then(c => c || fetch(req).then(r => guardar(req, r))));
  } else if (propia) {
    e.respondWith((async () => {
      const red = fetch(req).then(r => guardar(req, r));
      try { return await conLimite(red, 4000); }
      catch (err) {
        const c = await caches.match(req, { ignoreSearch: true });
        if (c) return c;
        return red; // sin copia guardada: esperar a la red
      }
    })());
  }
});
