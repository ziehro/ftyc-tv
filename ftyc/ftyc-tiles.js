// ─── Overpass / Location Init ───────────────────────────────────────────────

function chainWays(ways) {
  // ways have way.geometry = [{lat,lon},...] from out geom; — chain by matching endpoints
  const eps = 1e-5;
  const used = new Set();
  const chains = [];
  for (const way of ways) {
    if (used.has(way.id) || !way.geometry || !way.geometry.length) continue;
    const chain = way.geometry.map(g => [g.lat, g.lon]);
    used.add(way.id);
    let extended = true;
    while (extended) {
      extended = false;
      const [lLat, lLon] = chain[chain.length - 1];
      for (const w of ways) {
        if (used.has(w.id) || !w.geometry || !w.geometry.length) continue;
        const [fLat, fLon] = [w.geometry[0].lat, w.geometry[0].lon];
        const [eLat, eLon] = [w.geometry[w.geometry.length-1].lat, w.geometry[w.geometry.length-1].lon];
        if (Math.abs(fLat - lLat) < eps && Math.abs(fLon - lLon) < eps) {
          used.add(w.id);
          chain.push(...w.geometry.slice(1).map(g => [g.lat, g.lon]));
          extended = true; break;
        } else if (Math.abs(eLat - lLat) < eps && Math.abs(eLon - lLon) < eps) {
          used.add(w.id);
          chain.push(...[...w.geometry].reverse().slice(1).map(g => [g.lat, g.lon]));
          extended = true; break;
        }
      }
    }
    if (chain.length > 1) chains.push(chain);
  }
  return chains;
}


function _tileKey(lat, lng) {
  return `${Math.floor(lat / TILE_DEG)}_${Math.floor(lng / TILE_DEG)}`;
}

const TILE_CACHE_PREFIX = 'ftyc_coast_v3_';

function ensureNearbyTiles() {
  if (!LOCATION) return;
  const [lat, lng] = worldToLatLng(bx, bz);
  const tLat = Math.floor(lat / TILE_DEG) * TILE_DEG;
  const tLng = Math.floor(lng / TILE_DEG) * TILE_DEG;
  const isInitial = !_firstTileLoaded && _initialTileCount === 0;
  let newCount = 0;
  const startKeys = [];
  for (let dlat = -1; dlat <= 1; dlat++) {
    for (let dlng = -1; dlng <= 1; dlng++) {
      const tl = tLat + dlat * TILE_DEG;
      const tg = tLng + dlng * TILE_DEG;
      const key = _tileKey(tl, tg);
      if (!_loadedTiles.has(key)) {
        _loadedTiles.add(key);
        _fetchQueue.push([tl, tg]);
        newCount++;
        startKeys.push(key);
      }
    }
  }
  if (isInitial && newCount > 0) {
    _initialTileCount = newCount;
    _initialTilesDone = 0;
    _updateChartProgress();
    _probeFirstCharter(startKeys);
  }
  _drainFetchQueue();
}

// ─── First Charter ───────────────────────────────────────────────────────────
// If no captain has ever charted any of the 9 starting tiles (the box's tile
// cache has none of them, and this phone hasn't sailed here before), this
// captain is the first ever to sail here: celebrate, award the badge, and let
// them sail now on rough charts or wait for the full ones.
let _firstCharterHere = false;
function _probeFirstCharter(keys) {
  _firstCharterHere = false;
  if (!keys.length) return;
  try {
    if (keys.some(k => localStorage.getItem(TILE_CACHE_PREFIX + k))) return;
  } catch (e) {}
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 5000);
  fetch('https://driftwest.xyz/api/analytics/tiles-probe?keys=' + keys.map(k => '3-' + k).join(','), { signal: ctrl.signal })
    .then(r => { clearTimeout(tid); return r.ok ? r.json() : null; })
    .then(j => {
      if (!j || j.keys !== keys.length || j.cached.length) return;
      _firstCharterHere = true;
      if (GAME) { GAME.firstCharts = (GAME.firstCharts || 0) + 1; saveGame(); }
      if (_firstTileLoaded) { if (typeof unlockAchievement === 'function') unlockAchievement('first_charter'); return; }
      const panel = document.getElementById('chart-first');
      if (!panel) return;
      document.getElementById('chart-first-btns').style.display = '';
      document.getElementById('chart-first-wait').style.display = 'none';
      panel.style.display = 'block';
      const retry = document.getElementById('chart-retry');
      if (retry) retry.style.display = 'none';
      const sub = document.getElementById('chart-warn-sub');
      if (sub) sub.textContent = 'CHARTING NEW WATERS…';
    })
    .catch(() => {});
}
function firstCharterSailNow() { _releaseBoats(); }
function firstCharterWait() {
  document.getElementById('chart-first-btns').style.display = 'none';
  document.getElementById('chart-first-wait').style.display = 'block';
}
function _firstCharterVisible() {
  const p = document.getElementById('chart-first');
  return !!(p && p.style.display === 'block');
}

// Tiles this captain charted first get a wee pirate flag on the minimap.
const _charterFlags = new Set();
function _charterFlag(key) {
  if (_charterFlags.has(key) || typeof L === 'undefined' || typeof leafletMap === 'undefined' || !leafletMap) return;
  const m = /^(?:3-)?(-?\d+)_(-?\d+)$/.exec(key);
  if (!m) return;
  _charterFlags.add(key);
  const lat = (+m[1] + 0.5) * TILE_DEG, lng = (+m[2] + 0.5) * TILE_DEG;
  L.marker([lat, lng], {
    interactive: true,
    icon: L.divIcon({ className: '', html: '<div style="font-size:13px;line-height:13px;filter:drop-shadow(0 0 2px #000);">🏴‍☠️</div>', iconSize: [14, 14], iconAnchor: [7, 7] })
  }).bindTooltip('You charted these waters first', { direction: 'top' }).addTo(leafletMap);
}
function loadCharterFlags() {
  if (typeof getDeviceId !== 'function') return;
  fetch('https://driftwest.xyz/api/analytics/tiles-mine/' + encodeURIComponent(getDeviceId()))
    .then(r => r.ok ? r.json() : null)
    .then(j => { if (j && j.tiles) j.tiles.slice(-300).forEach(_charterFlag); })
    .catch(() => {});
}

function _updateChartProgress() {
  const bar = document.getElementById('chart-progress-bar');
  const lbl = document.getElementById('chart-progress-label');
  const sub = document.getElementById('chart-warn-sub');
  const total = _initialTileCount || 9;
  const successful = _initialTilesDone - _initialTilesFailed;
  const pct = Math.round((successful / total) * 100);
  if (bar) bar.style.width = pct + '%';
  let txt = successful + ' / ' + total + ' TILES';
  if (_initialTilesFailed > 0) txt += ' (' + _initialTilesFailed + ' failed)';
  if (lbl) lbl.textContent = txt;
  if (_initialTilesFailed > 0 && sub) sub.textContent = 'SOME TILES FAILED TO LOAD';
  const retry = document.getElementById('chart-retry');
  if (retry && retry.style.display === 'block') _showRetryUI();
}

function _drainFetchQueue() {
  while (_activeFetches < MAX_TILE_FETCHES && _fetchQueue.length > 0) {
    const [tLat, tLng] = _fetchQueue.shift();
    _activeFetches++;
    _fetchTile(tLat, tLng).then((ok) => {
      _activeFetches--;
      if (!_firstTileLoaded && _initialTileCount > 0) {
        if (ok) {
          _initialTilesDone++;
          _updateChartProgress();
          if (_initialTilesDone >= _initialTileCount) {
            _releaseBoats();
          }
        } else {
          // Mirror failed — re-queue tile for retry (max 2 retries)
          const key = _tileKey(tLat, tLng);
          const retries = (_tileRetries[key] || 0) + 1;
          _tileRetries[key] = retries;
          if (retries <= 2) {
            _loadedTiles.delete(key);
            _fetchQueue.push([tLat, tLng]);
          } else {
            // Tile exhausted retries — track failure
            _initialTilesFailed++;
            _initialTilesDone++;
            _updateChartProgress();
            if (_initialTilesDone >= _initialTileCount) {
              if (_initialTilesFailed > 0 && _initialTilesFailed >= _initialTileCount) {
                // ALL tiles failed — show retry UI
                _showRetryUI();
              } else if (_initialTilesFailed > 0) {
                // Some tiles loaded, some failed — show retry option but allow launch
                _showRetryUI();
              } else {
                _releaseBoats();
              }
            }
          }
        }
      }
      _drainFetchQueue();
    }).catch(() => {
      // Uncaught exception in tile processing — treat as failure and continue draining
      _activeFetches--;
      const key = _tileKey(tLat, tLng);
      const retries = (_tileRetries[key] || 0) + 1;
      _tileRetries[key] = retries;
      if (retries <= 2) {
        _loadedTiles.delete(key);
        _fetchQueue.push([tLat, tLng]);
      } else {
        _initialTilesFailed++;
        _initialTilesDone++;
        _updateChartProgress();
        if (_initialTilesDone >= _initialTileCount) _showRetryUI();
      }
      _drainFetchQueue();
    });
  }
}

// Two different situations used to share one "servers are slow — some tiles
// failed" message. If tiles are still in flight they DO usually arrive, so say
// so, spin, and offer to launch now (late tiles stream in and refloat boats).
// Only once nothing is left in flight is it a real failure worth a Retry.
function _showRetryUI() {
  const sub = document.getElementById('chart-warn-sub');
  const retry = document.getElementById('chart-retry');
  const loaded = _initialTilesDone - _initialTilesFailed;
  const stillLoading = _initialTilesDone < _initialTileCount;
  const spin = document.getElementById('chart-spin');
  const text = document.getElementById('chart-retry-text');
  const rBtn = document.getElementById('chart-retry-btn');
  const lBtn = document.getElementById('chart-launch-btn');
  // The First Charter panel already offers "sail now" while tiles stream in.
  if (stillLoading && _firstCharterVisible()) return;
  if (stillLoading) {
    if (sub) sub.textContent = 'STILL CHARTING — ' + loaded + ' OF ' + _initialTileCount + ' TILES IN';
    if (text) text.textContent = 'The coastline server is slow here, but it\'s still loading. Wait it out — or launch now and the coast fills in as it arrives.';
    if (spin) spin.style.display = 'inline-block';
    if (rBtn) rBtn.style.display = 'none';
    if (lBtn) lBtn.textContent = 'Launch Now';
  } else {
    if (sub) sub.textContent = loaded + ' of ' + _initialTileCount + ' tiles loaded — ' + _initialTilesFailed + ' failed';
    if (text) text.textContent = 'Coastline servers are slow — some tiles failed to load.';
    if (spin) spin.style.display = 'none';
    if (rBtn) rBtn.style.display = '';
    if (lBtn) lBtn.textContent = 'Launch Anyway';
  }
  if (retry) retry.style.display = 'block';
}

function retryFailedTiles() {
  const retry = document.getElementById('chart-retry');
  if (retry) retry.style.display = 'none';
  const sub = document.getElementById('chart-warn-sub');
  if (sub) sub.textContent = 'RETRYING FAILED TILES…';
  // Reset failed tile tracking — re-queue all tiles that failed
  _initialTilesDone -= _initialTilesFailed;
  const failedCount = _initialTilesFailed;
  _initialTilesFailed = 0;
  // Re-queue failed tiles (those with retries >= 2)
  for (const key in _tileRetries) {
    if (_tileRetries[key] >= 2) {
      _tileRetries[key] = 0; // reset retries
      _loadedTiles.delete(key);
      const [lat, lng] = key.split('_').map(Number);
      _fetchQueue.push([lat, lng]);
    }
  }
  _drainFetchQueue();
  // New fallback timer
  if (_fallbackTimer) clearTimeout(_fallbackTimer);
  _fallbackTimer = setTimeout(() => {
    if (!_firstTileLoaded) {
      if (_initialTilesFailed > 0) _showRetryUI();
      else _releaseBoats();
    }
  }, 45000);
}

function _releaseBoats() {
  if (_firstTileLoaded) return;
  if (_fallbackTimer) { clearTimeout(_fallbackTimer); _fallbackTimer = null; }
  _firstTileLoaded = true;
  buildTerrain();
  setTimeout(function() {
    if (typeof refreshMinimapCoastlines === 'function') refreshMinimapCoastlines();
    leafletMap.invalidateSize();
  }, 300);
  setTimeout(function() {
    if (typeof refreshMinimapCoastlines === 'function') refreshMinimapCoastlines();
    leafletMap.invalidateSize();
    console.log('[FTYC] Post-load: COAST_CHAINS=' + COAST_CHAINS.length + ' minimapPolylines=' + (window._minimapCoastlines ? window._minimapCoastlines.length : 0));
  }, 1500);
  // Player first — pin to open water, then place AI boats a good sail away (≥~800m,
  // in water) so ye can explore before stumbling into an encounter. This also fixes
  // "Sail Anywhere" spawns near islands, where an in-land AI offset used to relocate
  // to a random open-water point that could land right on top of the player.
  if (inLand(bx, bz)) { const pt = findOpenWater(); bx = pt[0]; bz = pt[1]; }
  // "Sail Anywhere" will happily take a tap on a hayfield, and inLand() calls that
  // open sea once it's more than 200m from the shore. Now that the water fill can
  // tell the difference, use it on the player's own berth before anything else.
  if (typeof waterReachInvalidate === 'function') waterReachInvalidate();
  if (typeof okWater === 'function' && !okWater(bx, bz)) {
    const pt = findOpenWater(); bx = pt[0]; bz = pt[1];
    waterReachInvalidate();
  }
  startX = bx; startZ = bz;
  // The AI berths are fixed offsets from the spawn (jx = sp.x - 200 etc), and
  // inLand() alone couldn't tell a bay from a hayfield 1km inland — which is how
  // Slide Out ended up parked ashore. Seed the water fill on the player's own
  // hull now that it's settled, then insist both AI berths are water she could
  // actually be sailed to.
  if (!okWater(jx, jz) || Math.hypot(jx - bx, jz - bz) < 160) { const pt = findOpenWaterFar(); jx = pt[0]; jz = pt[1]; }
  if (!okWater(sx, sz) || Math.hypot(sx - bx, sz - bz) < 160 || Math.hypot(sx - jx, sz - jz) < 40) { const pt = findOpenWaterFar(); sx = pt[0]; sz = pt[1]; }
  const warn = document.getElementById('chart-warn');
  if (warn) warn.style.display = 'none';
  const firstPanel = document.getElementById('chart-first');
  if (firstPanel) firstPanel.style.display = 'none';
  if (_firstCharterHere && typeof unlockAchievement === 'function') {
    setTimeout(() => unlockAchievement('first_charter'), 1200);
  }
  loadCharterFlags();
  // Show throttle / mode toggle based on vessel
  if (selectedBoat === 'slideout') {
    motorMode = true;
    document.getElementById('drive-mode-toggle').style.display = 'none';
    document.getElementById('throttle-panel').style.display = 'flex';
  } else if (selectedBoat === 'stelmo') {
    motorMode = false;
    document.getElementById('drive-mode-toggle').style.display = 'none';
    document.getElementById('throttle-panel').style.display = 'none';
  } else {
    motorMode = false;
    document.getElementById('drive-mode-toggle').style.display = 'block';
    document.getElementById('throttle-panel').style.display = 'none';
  }
  // trees disabled — isLandSide false-positives place them in water
  ROCKS = [];
  for (let i = 0; i < 5; i++) { const pt = findOpenWater(); ROCKS.push({x:pt[0], z:pt[1]-5, r:1.2+Math.random()}); }
  buildRockMeshes(ROCKS);
  // An empty roll would leave the patrol indexing undefined every frame, so keep
  // the hardcoded route rather than clear it if the water search came back dry.
  const wps = generateWaypoints(6);
  if (wps.length) { jimmyWaypoints.length = 0; wps.forEach(wp => jimmyWaypoints.push(wp)); }
  jimmyWpIdx = 0;
  const wps2 = generateWaypoints(6);
  if (wps2.length) { sparkyWaypoints.length = 0; wps2.forEach(wp => sparkyWaypoints.push(wp)); }
  sparkyWpIdx = 0;
  if (typeof fleetAnchorReset === 'function') fleetAnchorReset();
}

async function _fetchTile(tLat, tLng) {
  const S = tLat.toFixed(6), W = tLng.toFixed(6);
  const N = (tLat + TILE_DEG).toFixed(6), E = (tLng + TILE_DEG).toFixed(6);
  const bbox = `${S},${W},${N},${E}`;
  const cacheKey = TILE_CACHE_PREFIX + _tileKey(tLat, tLng);

  // Check localStorage cache first
  const tileId = _tileKey(tLat, tLng);
  let ways;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      ways = JSON.parse(cached);
    }
  } catch (e) {}

  // Try local tile server (Optiplex cache)
  if (!ways) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const resp = await fetch(`https://driftwest.xyz/api/analytics/tiles/3-${tileId}`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (resp.ok) {
        ways = await resp.json();
        try { localStorage.setItem(cacheKey, JSON.stringify(ways)); } catch (e) {}
      }
    } catch (e) {}
  }

  // Fall back to Overpass API mirrors
  if (!ways) {
    const query = `[out:json][timeout:30];(way["natural"="coastline"](${bbox});way["natural"="water"](${bbox});relation["natural"="water"](${bbox}););out geom;`;
    const mirrors = [
      'https://lz4.overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
      'https://overpass-api.de/api/interpreter',
    ];
    let data;
    for (const url of mirrors) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 15000);
        const resp = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(query), signal: ctrl.signal });
        clearTimeout(tid);
        if (resp.ok) { data = await resp.json(); break; }
      } catch (e) {}
    }
    if (!data || !data.elements) return false; // mirror fail — retry
    ways = data.elements.filter(e => e.type === 'way' && e.geometry);
    // Big lakes (Eagle Lake, etc.) are OSM multipolygon relations, not ways.
    // Expand their member ways: outer rings = water, inner rings = land islands.
    for (const rel of data.elements) {
      if (rel.type !== 'relation' || !rel.members) continue;
      const relWater = rel.tags && rel.tags.natural === 'water';
      for (const m of rel.members) {
        if (m.type !== 'way' || !m.geometry || !m.geometry.length) continue;
        const outer = m.role !== 'inner';
        ways.push({
          id: 'r' + rel.id + '_' + (m.ref != null ? m.ref : ways.length),
          geometry: m.geometry,
          tags: (relWater && outer) ? { natural: 'water' } : {},
        });
      }
    }
    // Cache to localStorage
    try { localStorage.setItem(cacheKey, JSON.stringify(ways)); } catch (e) {}
    // Cache to server for other players
    try {
      const dev = (typeof getDeviceId === 'function') ? getDeviceId() : '';
      fetch(`https://driftwest.xyz/api/analytics/tiles/3-${tileId}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-FTYC-Device': dev },
        body: JSON.stringify(ways)
      }).then(r => r.ok ? r.json() : null).then(j => {
        if (j && j.first) {
          _charterFlag(tileId);
          if (_firstTileLoaded && typeof showXPFloat === 'function') showXPFloat('🏴‍☠️ First to chart these waters');
        }
      }).catch(() => {});
    } catch (e) {}
  }
  if (!ways || !ways.length) return true; // open water tile — fine
  try {
    const coastlineWays = ways.filter(w => !w.tags || w.tags.natural !== 'water');
    const waterWays = ways.filter(w => w.tags && w.tags.natural === 'water');

    const newEntries = [];

    for (const c of chainWays(coastlineWays)) {
      const wc = c.map(([lat, lng]) => latLngToWorld(lat, lng));
      if (wc.length < 3) continue;
      const [fx, fz] = wc[0], [lx, lz] = wc[wc.length - 1];
      const closed = Math.hypot(fx - lx, fz - lz) < 50;
      if (closed) { newEntries.push({ chain: wc, closed, sign: 0 }); continue; }
      const { cross: testCross } = crossAtNearest(0, 0, wc);
      newEntries.push({ chain: wc, closed, sign: testCross > 0 ? -1 : 1 });
    }

    for (const c of chainWays(waterWays)) {
      const wc = c.map(([lat, lng]) => latLngToWorld(lat, lng));
      if (wc.length < 3) continue;
      const [fx, fz] = wc[0], [lx, lz] = wc[wc.length - 1];
      const closed = Math.hypot(fx - lx, fz - lz) < 50;
      if (closed) {
        newEntries.push({ chain: wc, closed, sign: 0, isWater: true });
      } else {
        const { cross: testCross } = crossAtNearest(0, 0, wc);
        newEntries.push({ chain: wc, closed, sign: testCross > 0 ? 1 : -1, isWater: true });
      }
    }

    if (!newEntries.length) return true;

    COAST_CHAINS.push(...newEntries);
    console.log('[FTYC] Tile', _tileKey(tLat, tLng), ':', newEntries.length, 'chains,', newEntries.reduce((s,e) => s + e.chain.length, 0), 'points');

    // Coastline streams in tile by tile, so a boat placed on "water" can find
    // itself inside a landmass that only just loaded. Refloat anyone stranded.
    if (typeof waterReachInvalidate === 'function') waterReachInvalidate();
    if (_firstTileLoaded && typeof nearestWater === 'function') {
      // Not just inLand() — a fresh chain can also cut a boat off from the sea
      // without ever putting it *inside* the band. okWater() catches both.
      if (!okWater(jx, jz)) { const pt = nearestWater(jx, jz, 90) || findOpenWaterFar(); if (pt) { jx = pt[0]; jz = pt[1]; console.log('[FTYC] new coast enclosed Slide Out — refloated'); } }
      if (!okWater(sx, sz)) { const pt = nearestWater(sx, sz, 90) || findOpenWaterFar(); if (pt) { sx = pt[0]; sz = pt[1]; console.log('[FTYC] new coast enclosed St. Elmo — refloated'); } }
    }

    // Draw red lines on minimap
    if (!window._minimapCoastlines) window._minimapCoastlines = [];
    if (!window._allChainsLL) window._allChainsLL = [];
    const newLL = newEntries.map(({chain}) => chain.map(([wx, wz]) => worldToLatLng(wx, wz)));
    newLL.forEach(pts => {
      if (pts.length < 2) return;
      window._minimapCoastlines.push(L.polyline(pts, { color: '#ff3333', weight: 2, opacity: 0.85 }).addTo(leafletMap));
      window._allChainsLL.push(pts);
      if (fullMap) {
        if (!window._fullMapCoastlines) window._fullMapCoastlines = [];
        window._fullMapCoastlines.push(L.polyline(pts, { color: '#ff3333', weight: 2, opacity: 0.85 }).addTo(fullMap));
      }
    });
    leafletMap.invalidateSize();

    // Add coast visuals for every new chain as tiles load
    newEntries.forEach(e => addCoast(e));
  } catch (e) {
    console.error('[FTYC] Tile processing error for', _tileKey(tLat, tLng), e);
    try { localStorage.removeItem(TILE_CACHE_PREFIX + _tileKey(tLat, tLng)); } catch (_) {}
  }
  return true;
}


// Two passes: first insist on water the player can actually sail to, then fall
// back to the plain band test. Without the first pass this happily returned a
// point in a field a mile inland — see okWater() in ftyc-world.js.
function findOpenWater() {
  const wR = LOCATION.radiusM / M_PER_UNIT;
  if (okWater(0, 0)) return [0, 0];
  for (let pass = 0; pass < 2; pass++) {
    const ok = pass === 0 ? okWater : (x, z) => !inLand(x, z);
    for (let i = 0; i < 1500; i++) {
      const x = (Math.random() * 2 - 1) * wR * 0.7;
      const z = wR * 0.1 + Math.random() * wR * 0.6;
      if (ok(x, z)) return [x, z];
    }
    for (let i = 0; i < 1500; i++) {
      const x = (Math.random() * 2 - 1) * wR * 0.7;
      const z = (Math.random() * 2 - 1) * wR * 0.7;
      if (ok(x, z)) return [x, z];
    }
  }
  return [0, 0];
}

// Open water at least ~800m from the player spawn (bx,bz) but within the loaded
// area, so AI boats start a real sail away. Falls back to the generic finder if
// the spot is too enclosed to satisfy the distance.
function findOpenWaterFar() {
  const wR = LOCATION.radiusM / M_PER_UNIT;
  const maxD = Math.min(260, wR * 0.85);
  const minD = Math.min(160, maxD * 0.6);
  for (let pass = 0; pass < 2; pass++) {
    const ok = pass === 0 ? okWater : (x, z) => !inLand(x, z);
    for (let i = 0; i < 2000; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = minD + Math.random() * (maxD - minD);
      const x = bx + Math.cos(ang) * d, z = bz + Math.sin(ang) * d;
      if (ok(x, z)) return [x, z];
    }
  }
  return findOpenWater();
}

// Patrol routes for the AI fleet. These used to be rolled in a box around the
// world ORIGIN — the harbour ye first sailed out of — and never rolled again, so
// sailing a mile off left Slide Out and St. Elmo circling an empty bay forever.
// The box now centres on a point handed in (the fleet anchor, which follows the
// player; see updateFleetLeash in ftyc-loop.js). Default centre is the player's
// own hull, so the first roll at location load is unchanged — he's at the spawn.
function generateWaypoints(n, cx, cz, spread) {
  const wR = LOCATION.radiusM / M_PER_UNIT;
  const R = spread || wR * 0.65;
  const ox = (typeof cx === 'number') ? cx : (typeof bx === 'number' ? bx : 0);
  const oz = (typeof cz === 'number') ? cz : (typeof bz === 'number' ? bz : 0);
  const wps = [];
  for (let attempts = 0; wps.length < n && attempts < 5000; attempts++) {
    const x = ox + (Math.random() * 2 - 1) * R;
    const z = oz + (Math.random() * 2 - 1) * R;
    if (okWater(x, z) && wps.every(w => Math.hypot(w[0] - x, w[1] - z) > 15)) {
      wps.push([x, z]);
    }
  }
  return wps;
}

function initLocation() {
  document.getElementById('choose-vessel').style.display = 'block';
  document.getElementById('boat-cards-container').style.display = 'flex';
}

function selectLocation(idx) {
  LOCATION = LOCATIONS[idx];
  const sp = LOCATION.spawn;
  // Player starts a little south of the bay centroid; AI boats spread far off so
  // they don't cluster on top of the player and fire an encounter at start.
  startX = sp.x; startZ = sp.z + 20;
  bx = startX; bz = startZ; bhdg = sp.hdg;
  bspd = 0;
  jx = sp.x - 200; jz = sp.z - 140; jhdg = (sp.hdg + 180) % 360;   // Slide Out — ~1km off toward Maple Bay Beach
  sx = sp.x + 220; sz = sp.z - 180; shdg = (sp.hdg + 90) % 360;    // St. Elmo — ~1km off toward Burgoyne
  if (typeof trackLocationUse === 'function') trackLocationUse(LOCATION.name);
  if (typeof trackBoatUse === 'function') trackBoatUse(selectedBoat);
  if (GAME && !GAME.captain) setTimeout(showCaptainCreate, 2000);
  const titleEl = document.getElementById('title');
  titleEl.textContent = LOCATION.name;
  titleEl.classList.remove('faded');
  if (window._titleFadeTO) clearTimeout(window._titleFadeTO);
  window._titleFadeTO = setTimeout(() => { titleEl.classList.add('faded'); }, 5000);
  const sinkLoc = document.getElementById('sink-location');
  if (sinkLoc) sinkLoc.textContent = 'Respawning at ' + LOCATION.name;
  document.getElementById('boat-select').style.display = 'none';
  const cw = document.getElementById('chart-warn');
  cw.style.display = 'flex';
  document.getElementById('chart-progress-bar').style.width = '0%';
  document.getElementById('chart-progress-label').textContent = '0 / 9 TILES';
  document.getElementById('chart-retry').style.display = 'none';
  const chartFirst = document.getElementById('chart-first');
  if (chartFirst) chartFirst.style.display = 'none';
  _firstCharterHere = false;
  document.getElementById('chart-warn-sub').textContent = 'LOADING COASTLINE DATA…';
  // Show minimap + overlay (hidden until now)
  const minimapEl = document.getElementById('leaflet-minimap');
  minimapEl.style.display = 'block';
  var minimapClick = document.getElementById('minimap-click');
  if (minimapClick) minimapClick.style.display = 'block';
  var minimapZoomBox = document.getElementById('minimap-zoom');
  if (minimapZoomBox) minimapZoomBox.style.display = 'flex';
  // Show mobile pause button on touch devices
  if ('ontouchstart' in window) document.getElementById('mobile-pause').style.display = 'block';
  setTimeout(() => {
    leafletMap.setView(worldToLatLng(0, 0), 13);
    leafletMap.invalidateSize();
    const boatEl = document.getElementById('lf-boat');
    const boatNames = { amphitrite: 'Amphitrite', slideout: 'Slide Out', stelmo: 'St. Elmo' };
    if (boatEl) boatEl.title = selectedBoat === 'amphitrite' ? 'You (Amphitrite)' : 'Amphitrite (AI)';
    const jimmyEl = document.getElementById('lf-jimmy');
    if (jimmyEl) jimmyEl.title = selectedBoat === 'slideout' ? 'You (Slide Out)' : 'Slide Out (AI)';
    const sparkyEl = document.getElementById('lf-sparky');
    if (sparkyEl) sparkyEl.title = selectedBoat === 'stelmo' ? 'You (St. Elmo)' : 'St. Elmo (AI)';
  }, 50);
  // Reset motor state
  motorMode = false; throttle = 0;
  document.getElementById('drive-mode-toggle').style.display = 'none';
  document.getElementById('throttle-panel').style.display = 'none';
  const ts = document.getElementById('throttle-slider'); if (ts) ts.value = 0;
  document.getElementById('throttle-val').textContent = '0%';
  // Apply visual settings for current terrain mode
  if (landMode === 'topo') {
    scene.fog = fogEnabled ? new THREE.FogExp2(0x8ab4cc, 0.0006) : null;
    renderer.setClearColor(0x87CEEB);
  } else if (landMode === 'natural') {
    scene.fog = fogEnabled ? new THREE.FogExp2(0x1a4a65, 0.0004) : null;
    renderer.setClearColor(0x000000);
  } else {
    scene.fog = fogEnabled ? new THREE.FogExp2(0x1a4a65, 0.0008) : null;
    renderer.setClearColor(0x000000);
  }
  // Reset tile state and start streaming
  _firstTileLoaded = false;
  _initialTileCount = 0;
  _initialTilesDone = 0;
  _initialTilesFailed = 0;
  _loadedTiles.clear();
  _fetchQueue = [];
  for (const k in _tileRetries) delete _tileRetries[k];
  COAST_CHAINS = [];
  if (typeof coastIndexReset === 'function') coastIndexReset();
  if (typeof waterReachInvalidate === 'function') waterReachInvalidate();
  // Clear 3D coast walls and trees from previous location
  scene.children.filter(o => ['coastWall','coastWallLine','tree','terrainMesh'].includes(o.name))
    .forEach(o => { o.geometry && o.geometry.dispose(); scene.remove(o); });
  if (window._minimapCoastlines) { window._minimapCoastlines.forEach(l => l.remove()); window._minimapCoastlines = []; }
  if (window._fullMapCoastlines) { window._fullMapCoastlines.forEach(l => l.remove()); window._fullMapCoastlines = []; }
  window._allChainsLL = [];
  ensureNearbyTiles();
  // Fallback: if tiles take too long, show retry UI (or release if it's truly open ocean)
  if (_fallbackTimer) clearTimeout(_fallbackTimer);
  _fallbackTimer = setTimeout(() => {
    if (!_firstTileLoaded) {
      // Check if any tiles actually failed vs still loading
      if (_initialTilesFailed > 0 || _initialTilesDone < _initialTileCount) {
        _showRetryUI();
      } else {
        _releaseBoats(); // all tiles done, open ocean
      }
    }
  }, 45000);
}

initLocation();
