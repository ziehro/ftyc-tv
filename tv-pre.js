// FTYC TV: runs BEFORE the game modules. The TV page loads only the game's world code
// (scene, terrain, boats, coast tiles); everything the phone UI would touch gets a quiet stand-in.
'use strict';
window.FTYC_TV = true;

// 1. Any element the game asks for that the TV page doesn't have: a hidden canvas
//    (a canvas answers .style, .textContent, .classList AND .getContext, so the compass code is happy too).
(function () {
  const real = document.getElementById.bind(document);
  let stash = null;
  document.getElementById = function (id) {
    const el = real(id);
    if (el) return el;
    if (!stash) { stash = document.createElement('div'); stash.id = 'tv-stash'; stash.style.display = 'none'; (document.body || document.documentElement).appendChild(stash); }
    const c = document.createElement('canvas');
    c.id = id; c.width = 2; c.height = 2;
    stash.appendChild(c);
    return c;
  };
})();

// 2. No Leaflet on the TV: the minimap calls become no-ops.
(function () {
  const layer = () => ({ addTo() { return this; }, remove() { return this; }, setLatLng() { return this; }, setLatLngs() { return this; }, on() { return this; } });
  window.L = { polyline: layer, marker: layer, circle: layer, circleMarker: layer, tileLayer: layer, divIcon: () => ({}), layerGroup: layer, map: () => window.leafletMap };
  window.leafletMap = { invalidateSize() {}, setView() {}, on() {}, removeLayer() {}, addLayer() {}, getZoom() { return 13; }, panTo() {} };
})();
window.getDeviceId = () => '';
window.fullMap = null;
window.GAME = null;

// 3. Network: the home Chromecast can't reach driftwest.xyz (router has no NAT loopback), so coast
//    tiles come from this site's own mirror first. The TV never writes anything to the box.
window.TV_BOX = null;   // true / false once probed
(function () {
  const realFetch = window.fetch.bind(window);
  const fake = (body, status) => Promise.resolve(new Response(JSON.stringify(body || {}), { status: status || 200, headers: { 'Content-Type': 'application/json' } }));
  function timed(url, opts, ms) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    return realFetch(url, Object.assign({}, opts || {}, { signal: ctrl.signal })).finally(() => clearTimeout(t));
  }
  window.fetch = function (url, opts) {
    const u = String(url && url.url || url);
    const method = (opts && opts.method || 'GET').toUpperCase();
    if (u.indexOf('driftwest.xyz') < 0) return realFetch(url, opts);
    if (method !== 'GET') return fake({ ok: true });                 // never upload from the TV
    const m = u.match(/\/api\/analytics\/tiles\/(3-[-0-9_]+)$/);
    if (m) {
      return timed('tiles/' + m[1] + '.json', {}, 6000).then(r => {
        if (r.ok || window.TV_BOX === false) return r;
        return timed(u, {}, 4000);
      }).catch(() => window.TV_BOX ? timed(u, {}, 4000) : fake({ error: 'offline' }, 404));
    }
    if (window.TV_BOX === false) return fake({ tiles: [], cached: [] });
    return timed(u, opts, 4000).catch(() => fake({ tiles: [], cached: [] }));
  };
  timed('https://driftwest.xyz/api/analytics/tiles-probe?keys=', {}, 2500)
    .then(r => { window.TV_BOX = r.ok; }).catch(() => { window.TV_BOX = false; });
})();
