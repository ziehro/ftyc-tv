// ─── Tile Streaming ─────────────────────────────────────────────────────────
const TILE_DEG = 0.05; // ~5.5km per tile
const _loadedTiles = new Set();
let _fetchQueue = [];
let _activeFetches = 0;
const MAX_TILE_FETCHES = 2;
let _firstTileLoaded = false;
let _lastTileCheck = 0;
let _lastTerrainCheck = 0;
let _initialTileCount = 0;
let _initialTilesDone = 0;
const _tileRetries = {};
let _initialTilesFailed = 0;
let _fallbackTimer = null;

function pointInPoly(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > pz) !== (zj > pz) && px < (xj - xi) * (pz - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ─── Coastline spatial index ────────────────────────────────────────────────
// isLandSide() used to walk EVERY chain in COAST_CHAINS and every segment of
// each one. COAST_CHAINS grows without bound as tiles stream in, and inLand()
// is called ~20 times a frame (player move + 2 AI boats + collision keepIfWet +
// waypoint sanitising + drop spawns). So after a few minutes of sailing the
// frame cost had climbed into the millions of segment tests per second and the
// game went choppy — exactly the "fine at first, choppy by minute 3" symptom.
//
// Fix: bucket each *segment* of the open chains into a coarse grid, keyed by
// the cells its bounding box (grown by COAST_INFLUENCE_DIST) touches. A lookup
// then only tests segments that could possibly be within influence distance.
// Closed polygons keep whole-chain tests but are gated behind a cached bbox.
//
// This is exact, not an approximation: any segment nearer than
// COAST_INFLUENCE_DIST is guaranteed to be in the point's own cell, so the
// nearest candidate equals the true nearest whenever the answer can be "land".
const COAST_CELL = 64;          // world units per grid cell (>COAST_INFLUENCE_DIST)
let _cgGrid = null;             // Map(cellKey → flat [entryIdx, segIdx, ...])
let _cgPolys = [];              // closed chains: {e, minx, maxx, minz, maxz}
let _cgLong = [];               // freakishly long segments — always tested
let _cgCount = 0;               // how many COAST_CHAINS entries are indexed
let _cgD = [], _cgS = [], _cgMark = [], _cgTouched = [], _cgEpoch = 0;

function coastIndexReset() {
  _cgGrid = null; _cgPolys = []; _cgLong = []; _cgCount = 0;
}
window.coastIndexReset = coastIndexReset;

function _cgKey(cx, cz) { return cx * 1048576 + cz; }

// Incremental: only the chains added since the last call get bucketed, so a
// tile landing costs its own points and nothing more.
function coastIndexEnsure() {
  if (_cgGrid && _cgCount === COAST_CHAINS.length) return;
  if (!_cgGrid || COAST_CHAINS.length < _cgCount) {
    _cgGrid = new Map(); _cgPolys = []; _cgLong = []; _cgCount = 0;
  }
  const R = COAST_INFLUENCE_DIST;
  for (let ei = _cgCount; ei < COAST_CHAINS.length; ei++) {
    const e = COAST_CHAINS[ei], ch = e.chain;
    if (!ch || ch.length < 2) continue;
    if (e.closed) {
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
      for (let i = 0; i < ch.length; i++) {
        const px = ch[i][0], pz = ch[i][1];
        if (px < minx) minx = px; if (px > maxx) maxx = px;
        if (pz < minz) minz = pz; if (pz > maxz) maxz = pz;
      }
      _cgPolys.push({ e, minx: minx - R, maxx: maxx + R, minz: minz - R, maxz: maxz + R });
      continue;
    }
    for (let i = 0; i < ch.length - 1; i++) {
      const x1 = ch[i][0], z1 = ch[i][1], x2 = ch[i + 1][0], z2 = ch[i + 1][1];
      const c0 = Math.floor((Math.min(x1, x2) - R) / COAST_CELL);
      const c1 = Math.floor((Math.max(x1, x2) + R) / COAST_CELL);
      const r0 = Math.floor((Math.min(z1, z2) - R) / COAST_CELL);
      const r1 = Math.floor((Math.max(z1, z2) + R) / COAST_CELL);
      if ((c1 - c0 + 1) * (r1 - r0 + 1) > 256) { _cgLong.push(ei, i); continue; }
      for (let cx = c0; cx <= c1; cx++) {
        for (let cz = r0; cz <= r1; cz++) {
          const k = _cgKey(cx, cz);
          let a = _cgGrid.get(k);
          if (!a) { a = []; _cgGrid.set(k, a); }
          a.push(ei, i);
        }
      }
    }
  }
  _cgCount = COAST_CHAINS.length;
}

// Keep the nearest candidate segment per chain. Epoch-stamped so nothing has to
// be cleared between calls — no allocation in the hot path.
function _cgScan(list, x, z) {
  for (let k = 0; k < list.length; k += 2) {
    const ei = list[k], si = list[k + 1];
    const ch = COAST_CHAINS[ei].chain;
    const p1 = ch[si], p2 = ch[si + 1];
    const x1 = p1[0], z1 = p1[1];
    const dx = p2[0] - x1, dz = p2[1] - z1;
    const len2 = dx * dx + dz * dz;
    if (len2 === 0) continue;
    let t = ((x - x1) * dx + (z - z1) * dz) / len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const ex = x - (x1 + t * dx), ez = z - (z1 + t * dz);
    const d2 = ex * ex + ez * ez;
    if (_cgMark[ei] !== _cgEpoch) {
      _cgMark[ei] = _cgEpoch; _cgD[ei] = d2; _cgS[ei] = si; _cgTouched.push(ei);
    } else if (d2 < _cgD[ei]) { _cgD[ei] = d2; _cgS[ei] = si; }
  }
}

function isLandSide(x, z) {
  if (!COAST_CHAINS.length) return false;
  coastIndexEnsure();

  // Closed chains — islands (inside = land) and water polys (just outside = land)
  for (let i = 0; i < _cgPolys.length; i++) {
    const b = _cgPolys[i];
    if (x < b.minx || x > b.maxx || z < b.minz || z > b.maxz) continue;
    const e = b.e;
    if (e.isWater) {
      if (!pointInPoly(x, z, e.chain) &&
          crossAtNearest(x, z, e.chain).dist < COAST_INFLUENCE_DIST) return true;
    } else if (pointInPoly(x, z, e.chain)) return true;
  }

  // Open chains — only the segments bucketed at this point
  const cell = _cgGrid.get(_cgKey(Math.floor(x / COAST_CELL), Math.floor(z / COAST_CELL)));
  if (!cell && !_cgLong.length) return false;
  _cgEpoch++; _cgTouched.length = 0;
  if (cell) _cgScan(cell, x, z);
  if (_cgLong.length) _cgScan(_cgLong, x, z);
  const R2 = COAST_INFLUENCE_DIST * COAST_INFLUENCE_DIST;
  for (let k = 0; k < _cgTouched.length; k++) {
    const ei = _cgTouched[k];
    if (_cgD[ei] >= R2) continue;
    const e = COAST_CHAINS[ei], ch = e.chain, si = _cgS[ei];
    const x1 = ch[si][0], z1 = ch[si][1], x2 = ch[si + 1][0], z2 = ch[si + 1][1];
    if (((x2 - x1) * (z - z1) - (z2 - z1) * (x - x1)) * e.sign > 0) return true;
  }
  return false;
}

function inLand(x, z) {
  if (isLandSide(x, z)) return true;
  for (const r of ROCKS) {
    if (Math.hypot(x - r.x, z - r.z) < r.r) return true;
  }
  return false;
}

// ─── Water connectivity ─────────────────────────────────────────────────────
// inLand() is a coastal *band* test: COAST_INFLUENCE_DIST (40u = 200m) either
// side of a mapped coastline is solid, and anything past it reads as water —
// including a farmer's field a mile inland. Harmless for hull collision, since
// ye can never cross the band to get there. But the placement helpers used the
// same test, so they'd happily hand back a berth in a paddock: the blue Slide
// Out square parked ashore, walled in by the band, wiggling against it forever.
// The stuck detector never fired either, because inLand() said it was afloat.
//
// So keep the band for collision, and answer *placement* with a stronger
// question: is this water the player could actually sail to? Flood-fill the
// water from the player's own hull and treat everything the fill can't reach
// as dry, whatever the band says.
const WR_CELL = 5;                 // world units per cell (25 m)
const WR_MIN_CELLS = 40;           // a fill smaller than this is not to be trusted
const WR_REBUILD_MS = 5000;        // the fill costs a few thousand inLand()s
let _wr = null;                    // { ox, oz, w, h, bits } | null when unusable
let _wrChains = -1;                // COAST_CHAINS.length the fill was built from
let _wrNextBuild = 0;

function waterReachInvalidate() { _wrChains = -1; _wrNextBuild = 0; }
window.waterReachInvalidate = waterReachInvalidate;

// Lazy 4-way flood fill from (sx0,sz0). Only cells the fill actually reaches get
// an inLand() test, so the inland mass behind the band is never visited at all —
// the cost is the water area plus its rim, not the whole box. 4-way (not 8-way)
// so the fill can't leak diagonally through a closed band.
function buildWaterReach(cx, cz) {
  if (!LOCATION || !COAST_CHAINS.length) return null;
  // Box is centred on the player, not the world origin — ye can sail well clear
  // of the starting bay, and a box pinned to the origin would quietly stop
  // covering ye, dropping every placement back to the old band-only test.
  const half = (LOCATION.radiusM / M_PER_UNIT) * 1.4;
  const ox = cx - half, oz = cz - half;
  const w = Math.ceil((half * 2) / WR_CELL), h = w;
  // …but seed the fill at the origin where we can. Every open chain's sign is
  // set by crossAtNearest(0, 0, …), so (0,0) is water *by construction* — it's
  // the one point the whole coastline model guarantees is sea. Seeding on the
  // player instead would invert the fill if he ever started ashore (a "Sail
  // Anywhere" spawn dropped inland), marking the field as sea and the sea as
  // land. Fall back to the player only once he's sailed the origin off the box,
  // by which point he's plainly reached where he is by water.
  let sx0 = cx, sz0 = cz;
  if (Math.abs(cx) < half && Math.abs(cz) < half && !inLand(0, 0)) { sx0 = 0; sz0 = 0; }
  const ci = Math.floor((sx0 - ox) / WR_CELL), cj = Math.floor((sz0 - oz) / WR_CELL);
  if (ci < 0 || cj < 0 || ci >= w || cj >= h) return null;
  if (inLand(ox + (ci + 0.5) * WR_CELL, oz + (cj + 0.5) * WR_CELL)) return null;
  const bits = new Uint8Array(w * h);          // 0 untested, 1 water, 2 land
  const queue = [cj * w + ci];
  bits[queue[0]] = 1;
  let head = 0, wet = 1;
  while (head < queue.length) {
    const c = queue[head++];
    const i = c % w, j = (c - i) / w;
    for (let d = 0; d < 4; d++) {
      const ni = i + (d === 0 ? 1 : d === 1 ? -1 : 0);
      const nj = j + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nc = nj * w + ni;
      if (bits[nc]) continue;
      if (inLand(ox + (ni + 0.5) * WR_CELL, oz + (nj + 0.5) * WR_CELL)) { bits[nc] = 2; continue; }
      bits[nc] = 1; wet++; queue.push(nc);
    }
  }
  if (wet < WR_MIN_CELLS) return null;         // fail open rather than confine everyone
  return { ox, oz, w, h, bits, cx: cx, cz: cz, half };
}

function waterReachEnsure() {
  // Rebuild when the coastline grew, or when the player has sailed far enough
  // that the box no longer safely surrounds them.
  const drifted = _wr && Math.hypot(bx - _wr.cx, bz - _wr.cz) > _wr.half * 0.35;
  if (_wrChains === COAST_CHAINS.length && !drifted) return _wr;
  const now = Date.now();
  if (_wrChains !== -1 && now < _wrNextBuild) return _wr;   // throttled — use the stale fill
  _wrNextBuild = now + WR_REBUILD_MS;
  _wrChains = COAST_CHAINS.length;
  _wr = buildWaterReach(bx, bz);
  return _wr;
}

function _wrLookup(m, x, z) {
  const i = Math.floor((x - m.ox) / WR_CELL), j = Math.floor((z - m.oz) / WR_CELL);
  if (i < 0 || j < 0 || i >= m.w || j >= m.h) return null;   // outside the filled box
  return m.bits[j * m.w + i] === 1;
}

// Water the player can actually sail to. Fails open — no usable fill, or a point
// outside the filled box, falls back to the plain band test, so this can only
// ever be stricter than the old behaviour and never looser.
function isWaterConnected(x, z) {
  const m = waterReachEnsure();
  if (!m) return !inLand(x, z);
  const r = _wrLookup(m, x, z);
  return r === null ? !inLand(x, z) : r;
}

// Same question without the rebuild — safe to call every frame.
function isWaterConnectedCached(x, z) {
  if (!_wr) return !inLand(x, z);
  const r = _wrLookup(_wr, x, z);
  return r === null ? !inLand(x, z) : r;
}

// The canonical "can a hull be put here" test. Every placement helper uses it.
// Rebuilds the fill if the coastline has moved on, so keep it off the hot path.
function okWater(x, z) { return !inLand(x, z) && isWaterConnected(x, z); }

// Same answer from whatever fill we already have — no rebuild, so this is the one
// to call every frame or twice a second. Worst case it's a tick out of date.
function okWaterCached(x, z) { return !inLand(x, z) && isWaterConnectedCached(x, z); }

// Nearest open water to a point that's ended up inside land. AI boats can get
// embedded — a shove from a bumping hull, or a coastline chain that streams in
// *after* the boat was already sitting there — and once inside, every candidate
// step is also inland, so they freeze on the beach forever. Ring-search outward
// and hand back a spot to shift them to. Returns null if nothing's close.
function nearestWater(x, z, maxR) {
  const R = maxR || 90;
  for (let r = 2; r <= R; r += 2) {
    const steps = Math.max(8, Math.round(r * 2));
    const off = Math.random() * Math.PI * 2;   // jitter so boats don't all pop to the same bearing
    for (let i = 0; i < steps; i++) {
      const a = off + (i / steps) * Math.PI * 2;
      const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
      if (okWater(nx, nz)) return [nx, nz];
    }
  }
  return null;
}

// ─── HUD Update ────────────────────────────────────────────────────────────
let _lastHudPos = '';
function updateHUD() {
  const a = angleToWind();
  document.getElementById('hdg').textContent = `Hdg: ${Math.round(bhdg)}°`;
  document.getElementById('spd').textContent = `Spd: ${bspd.toFixed(1)} kn`;
  if (document.body.classList.contains('fs-mode')) {
    const fsv = document.getElementById('fs-speed-val');
    if (fsv) fsv.textContent = `${bspd.toFixed(1)} kn`;
  }
  document.getElementById('wind').textContent = `Wind: ${Math.round(windDir)}° / ${windSpd.toFixed(0)}kn`;
  document.getElementById('point').textContent = (motorMode || selectedBoat === 'slideout')
    ? `Engine: ${throttle}%`
    : `Point: ${getPointOfSail(a)}`;
  if (selectedBoat === 'stelmo') document.getElementById('point').textContent = `Point: ${getPointOfSail(a)}`;
  const [lat, lng] = worldToLatLng(bx, bz);
  const latStr = Math.abs(lat).toFixed(2) + (lat >= 0 ? '°N' : '°S');
  const lngStr = Math.abs(lng).toFixed(2) + (lng >= 0 ? '°E' : '°W');
  const posStr = `${latStr} ${lngStr}`;
  if (posStr !== _lastHudPos) {
    document.getElementById('pos').textContent = posStr;
    _lastHudPos = posStr;
  }
  const onLand = inLand(bx, bz);
  const terrainEl = document.getElementById('terrain');
  let depthStr = 'At Sea';
  if (sinking) { depthStr = 'SINKING'; }
  else if (onLand) { depthStr = 'GROUNDED'; }
  else if (terrainGrid) {
    const { grid, GRID, wR, step, originX = 0, originZ = 0 } = terrainGrid;
    const col = Math.round((bx - originX + wR) / step);
    const row = Math.round((bz - originZ + wR) / step);
    if (col >= 0 && col < GRID && row >= 0 && row < GRID) {
      const elev = grid[row * GRID + col];
      if (elev < 10) {
        const depthM = elev <= 0 ? Math.abs(elev) + 20 : Math.max(1, 10 - elev);
        depthStr = `Depth: ~${Math.round(depthM)}m`;
      }
    }
  }
  terrainEl.textContent = depthStr;
  terrainEl.style.color = sinking ? '#ff4040' : (onLand ? '#e05050' : '#50a0e0');
  const goldEl = document.getElementById('gold-hud');
  if (goldEl && GAME) {
    const raids = GAME.yachtRaids ? ` · 🏴‍☠️${GAME.yachtRaids}` : '';
    goldEl.textContent = `🪙 ${GAME.doubloons} · ${GAME.nmSailed.toFixed(1)}nm${raids}`;
  }
}

// ─── Compass ───────────────────────────────────────────────────────────────
const compCanvas = document.getElementById('compass');
compCanvas.width = 80; compCanvas.height = 80;
const cc = compCanvas.getContext('2d');

function drawCompass() {
  cc.clearRect(0, 0, 80, 80);
  cc.beginPath();
  cc.arc(40, 40, 36, 0, Math.PI * 2);
  cc.fillStyle = 'rgba(0,20,35,0.75)';
  cc.fill();
  cc.strokeStyle = '#2a5a7a';
  cc.lineWidth = 1.5;
  cc.stroke();

  ['N','E','S','W'].forEach((d, i) => {
    const a = i * Math.PI / 2 - Math.PI / 2;
    cc.fillStyle = d === 'N' ? '#e05050' : '#7aafc8';
    cc.font = 'bold 9px Georgia';
    cc.textAlign = 'center';
    cc.textBaseline = 'middle';
    cc.fillText(d, 40 + Math.cos(a) * 26, 40 + Math.sin(a) * 26);
  });

  // Heading needle
  const hr = (bhdg - 90) * Math.PI / 180;
  cc.beginPath();
  cc.moveTo(40, 40);
  cc.lineTo(40 + Math.cos(hr) * 28, 40 + Math.sin(hr) * 28);
  cc.strokeStyle = '#e8d8a0';
  cc.lineWidth = 2.5;
  cc.stroke();

  // Wind
  const wr = (windDir - 90) * Math.PI / 180;
  cc.beginPath();
  cc.moveTo(40, 40);
  cc.lineTo(40 + Math.cos(wr) * 18, 40 + Math.sin(wr) * 18);
  cc.strokeStyle = 'rgba(100,180,255,0.7)';
  cc.lineWidth = 1.5;
  cc.setLineDash([3, 2]);
  cc.stroke();
  cc.setLineDash([]);
}

// ─── Wind Gauge ────────────────────────────────────────────────────────────
const windCanvas = document.getElementById('windgauge');
let wc = null;
if (windCanvas) { windCanvas.width = 80; windCanvas.height = 80; wc = windCanvas.getContext('2d'); }

function drawWindGauge() {
  if (!wc) return;
  wc.clearRect(0, 0, 80, 80);

  // Dial
  wc.beginPath();
  wc.arc(40, 40, 36, 0, Math.PI * 2);
  wc.fillStyle = 'rgba(0,20,35,0.75)';
  wc.fill();
  wc.strokeStyle = '#2a5a7a';
  wc.lineWidth = 1.5;
  wc.stroke();

  // Compass ticks
  ['N','E','S','W'].forEach((d, i) => {
    const a = i * Math.PI / 2 - Math.PI / 2;
    wc.fillStyle = '#456';
    wc.font = 'bold 7px Georgia';
    wc.textAlign = 'center';
    wc.textBaseline = 'middle';
    wc.fillText(d, 40 + Math.cos(a) * 30, 40 + Math.sin(a) * 30);
  });

  // Wind arrow — points the way the wind blows TO (windDir = direction it comes FROM)
  const wr = (windDir + 90) * Math.PI / 180;
  const tipX = 40 + Math.cos(wr) * 24, tipY = 40 + Math.sin(wr) * 24;
  const tailX = 40 - Math.cos(wr) * 22, tailY = 40 - Math.sin(wr) * 22;
  wc.beginPath();
  wc.moveTo(tailX, tailY);
  wc.lineTo(tipX, tipY);
  wc.strokeStyle = '#64b4ff';
  wc.lineWidth = 3;
  wc.lineCap = 'round';
  wc.stroke();
  // Arrowhead
  const ah = 0.5;
  wc.beginPath();
  wc.moveTo(tipX, tipY);
  wc.lineTo(tipX - Math.cos(wr - ah) * 9, tipY - Math.sin(wr - ah) * 9);
  wc.lineTo(tipX - Math.cos(wr + ah) * 9, tipY - Math.sin(wr + ah) * 9);
  wc.closePath();
  wc.fillStyle = '#64b4ff';
  wc.fill();

  // Speed readout
  wc.fillStyle = '#e8d8a0';
  wc.font = 'bold 14px Georgia';
  wc.textAlign = 'center';
  wc.textBaseline = 'middle';
  wc.fillText(windSpd.toFixed(0), 40, 39);
  wc.fillStyle = '#7aafc8';
  wc.font = '7px Georgia';
  wc.fillText('kn', 40, 51);
}

// ─── World ↔ Real-World Geo ───────────────────────────────────────────────
// Scale: 5 metres per world unit. Z+ = south (north = negative Z).
// Origin and radius come from LOCATION config.
const M_PER_UNIT = 5;
const LAT_DEG_PER_M = 1 / 111320;

function worldToLatLng(wx, wz) {
  const lngDeg = 1 / (111320 * Math.cos(LOCATION.lat * Math.PI / 180));
  return [
    LOCATION.lat - wz * M_PER_UNIT * LAT_DEG_PER_M,
    LOCATION.lng + wx * M_PER_UNIT * lngDeg
  ];
}

function latLngToWorld(lat, lng) {
  const lngDeg = 1 / (111320 * Math.cos(LOCATION.lat * Math.PI / 180));
  const wx = (lng - LOCATION.lng) / lngDeg / M_PER_UNIT;
  const wz = -(lat - LOCATION.lat) / LAT_DEG_PER_M / M_PER_UNIT;
  return [wx, wz];
}

// ─── Sinking ───────────────────────────────────────────────────────────────
function startSinking() {
  if (sinking) return;
  // A Salvage Buoy fished out of the drink buys ye one free grounding — the crew
  // kedges her off the shoal instead of watching her go down. Only spend it if
  // there's actually water to kedge to, or we'd burn buoys every frame.
  if (typeof puUseSalvage === 'function') {
    const pt = nearestWater(bx, bz, 120);
    if (pt && puUseSalvage()) {
      bx = pt[0]; bz = pt[1]; bspd = 0;
      wakeTrail = [];
      return;
    }
  }
  sinking = true;
  sinkTimer = 0;
  bspd = 0;
  if (GAME) { GAME.groundings++; saveGame(); checkAchievements(); }
  const el = document.getElementById('sink-msg');
  if (el) el.style.display = 'flex';
}
function resetAfterSink() {
  sinking = false;
  sinkTimer = 0;
  bx = startX; bz = startZ; bhdg = LOCATION ? LOCATION.spawn.hdg : 0; bspd = 0;
  const pGroup = (typeof getPlayerBoatGroup === 'function') ? getPlayerBoatGroup() :
    (selectedBoat === 'amphitrite' ? boatGroup : selectedBoat === 'slideout' ? jimmyGroup : sparkyGroup);
  pGroup.position.y = 0.4;
  pGroup.rotation.x = 0;
  pGroup.rotation.z = 0;
  const el = document.getElementById('sink-msg');
  if (el) el.style.display = 'none';
  wakeTrail = [];
}

// ─── Camera ────────────────────────────────────────────────────────────────
let camPitch = 0.3;  // vertical angle (radians above horizon)
const CAM_DIST = 18;
const CAM_HEIGHT = 6;
let smoothCamX = bx, smoothCamZ = bz;

