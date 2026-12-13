// ─── Boat Selection ─────────────────────────────────────────────────────────
let selectedBoat = 'amphitrite'; // 'amphitrite' | 'slideout' | 'stelmo'

function chooseBoat(id) {
  selectedBoat = id;
  document.getElementById('choose-vessel').style.display = 'none';
  document.getElementById('boat-cards-container').style.display = 'none';
  document.getElementById('spawn-select').style.display = 'block';
  document.querySelector('#spawn-select h2').textContent = 'Where do you want to sail?';
  buildSpawnCards();
}

// ─── Spawn choices ───────────────────────────────────────────────────────────
// Shared by every path that reaches the "Where do you want to sail?" screen
// (stock boats, unlockables and custom builds) so the card list stays in step.
function buildSpawnCards() {
  const container = document.getElementById('spawn-cards');
  if (!container) return;
  container.innerHTML = '';

  // "Last position" — only offered when there's a live saved session to sail
  // back into. Keeps the vessel just picked; only the anchorage is restored.
  const saved = (typeof loadSavedSession === 'function') ? loadSavedSession() : null;
  if (saved && isFinite(saved.bx) && isFinite(saved.bz)) {
    const mins = Math.round((Date.now() - saved.ts) / 60000);
    const ago = mins < 1 ? 'just now' : (mins < 60 ? mins + ' min ago' : Math.round(mins / 60) + 'h ago');
    const lastCard = document.createElement('div');
    lastCard.className = 'boat-card';
    lastCard.style.border = '1px solid #2a7ab0';
    lastCard.style.background = 'rgba(18,48,72,0.5)';
    lastCard.onclick = () => sailFromLastPosition();
    lastCard.innerHTML = `<div class="bname" style="color:#5cdb8a;">&#9875; Your Last Position</div>`
      + `<div class="btype">${saved.locationName || 'Open water'}</div>`
      + `<div class="byear" style="color:#4a7a98;">${ago}</div>`;
    container.appendChild(lastCard);
  }

  LOCATIONS.forEach((loc, i) => {
    const card = document.createElement('div');
    card.className = 'boat-card';
    card.onclick = () => selectLocation(i);
    card.innerHTML = `<div class="bname">${loc.name}</div><div class="btype">${loc.desc}</div>`;
    container.appendChild(card);
  });

  // "Sail Anywhere" card
  const anyCard = document.createElement('div');
  anyCard.className = 'boat-card';
  anyCard.style.border = '1px solid #2a8a5a';
  anyCard.style.background = 'rgba(20,60,40,0.5)';
  anyCard.onclick = () => openAnywhereMap();
  anyCard.innerHTML = `<div class="bname" style="color:#5cdb8a;">&#127758; Sail Anywhere</div><div class="btype">Pick any spot on Earth</div>`;
  container.appendChild(anyCard);
}

// Drop anchor exactly where the last session left off, but in whichever boat
// was just chosen — so this is a change of vessel, not a plain resume. Motor
// state is deliberately left to selectLocation(), which sets it per vessel.
function sailFromLastPosition() {
  const data = (typeof loadSavedSession === 'function') ? loadSavedSession() : null;
  if (!data) { buildSpawnCards(); return; }   // expired between render and tap
  landMode   = data.landMode || landMode;
  windDir    = (data.windDir  !== undefined) ? data.windDir  : windDir;
  windSpd    = (data.windSpd  !== undefined) ? data.windSpd  : windSpd;
  fogEnabled = (data.fogEnabled !== undefined) ? data.fogEnabled : fogEnabled;

  let locIdx = data.locationIdx, lostAnchorage = false;
  const missing = locIdx === undefined || locIdx < 0 || locIdx >= LOCATIONS.length
    || (data.locationLat !== undefined && LOCATIONS[locIdx].lat !== data.locationLat);
  if (missing) {
    // Saved at a custom spot (or the list shifted) — rebuild the anchorage.
    if (!isFinite(data.locationLat) || !isFinite(data.locationLng)) { locIdx = 0; lostAnchorage = true; }
    else {
      LOCATIONS.push({
        name: data.locationName || `${data.locationLat.toFixed(3)}, ${data.locationLng.toFixed(3)}`,
        desc: 'Custom Location', lat: data.locationLat, lng: data.locationLng,
        radiusM: 1500, spawn: { x: 0, z: 0, hdg: 180 }
      });
      locIdx = LOCATIONS.length - 1;
    }
  }
  const rp = document.getElementById('resume-prompt');
  if (rp) rp.style.display = 'none';
  selectLocation(locIdx);
  // Same handoff resumeSavedSession() uses: land the coords after the location
  // sets its default spawn, but before the tiles finish and release the boats.
  setTimeout(() => {
    // Coords are only meaningful in the world frame of their own anchorage; if
    // that was unrecoverable we fall back to the default spawn at location 0.
    if (!lostAnchorage) { bx = data.bx; bz = data.bz; bhdg = data.bhdg; }
    bspd = 0;
  }, 100);
}

function openAnywhereMap() {
  document.getElementById('spawn-select').style.display = 'none';
  const overlay = document.createElement('div');
  overlay.id = 'anywhere-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.95);display:flex;flex-direction:column;align-items:center;';
  overlay.innerHTML = `
    <div style="color:#5cdb8a;font-size:1.1rem;padding:14px 0 6px;font-family:serif;">Tap the water to drop anchor</div>
    <div style="color:#4a7a98;font-size:0.7rem;margin-bottom:8px;">Pick any coastal spot — tiles will load automatically</div>
    <div id="anywhere-map" style="width:96%;max-width:900px;flex:1;border-radius:8px;overflow:hidden;margin-bottom:10px;"></div>
    <div style="padding:6px 0 14px;"><span onclick="closeAnywhereMap()" style="color:#4a7a98;cursor:pointer;font-size:0.7rem;">&larr; back to locations</span></div>
  `;
  document.body.appendChild(overlay);
  setTimeout(() => {
    const am = L.map('anywhere-map', { zoomControl: true, attributionControl: false }).setView([30, 0], 3);
    addBaseMap(am);
    addSeamarks(am, 0.7);
    window._anywhereMap = am;
    let marker = null;
    am.on('click', function(e) {
      const lat = e.latlng.lat, lng = e.latlng.lng;
      if (marker) marker.setLatLng([lat, lng]);
      else {
        marker = L.circleMarker([lat, lng], { radius: 8, color: '#5cdb8a', fillColor: '#2a8a5a', fillOpacity: 0.8, weight: 2 }).addTo(am);
      }
      const confirmBtn = document.getElementById('anywhere-confirm');
      if (confirmBtn) confirmBtn.remove();
      const btn = document.createElement('div');
      btn.id = 'anywhere-confirm';
      btn.style.cssText = 'position:absolute;bottom:60px;left:50%;transform:translateX(-50%);z-index:10000;background:#2a8a5a;color:#fff;padding:10px 28px;border-radius:6px;cursor:pointer;font-family:serif;font-size:0.9rem;';
      btn.textContent = `Sail here (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      btn.onclick = () => selectCustomLocation(lat, lng);
      overlay.appendChild(btn);
    });
  }, 100);
}

function closeAnywhereMap() {
  const ov = document.getElementById('anywhere-overlay');
  if (ov) { if (window._anywhereMap) { window._anywhereMap.remove(); window._anywhereMap = null; } ov.remove(); }
  document.getElementById('spawn-select').style.display = 'block';
}

function selectCustomLocation(lat, lng) {
  const ov = document.getElementById('anywhere-overlay');
  if (ov) { if (window._anywhereMap) { window._anywhereMap.remove(); window._anywhereMap = null; } ov.remove(); }
  const customLoc = { name: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, desc: 'Custom Location', lat: lat, lng: lng, radiusM: 1500, spawn: { x: 0, z: 0, hdg: 180 } };
  LOCATIONS.push(customLoc);
  if (GAME) { GAME.usedCustomLoc = true; saveGame(); }
  selectLocation(LOCATIONS.length - 1);
}

// ─── Boat State ────────────────────────────────────────────────────────────
let bx = 0, bz = 40, bhdg = 90, bspd = 0;
let _collisionCooldown = 0;
let windDir = 220, windSpd = 12;
let windPaused = false, fogEnabled = true;
let motorMode = false, throttle = 0;
let keys = {};
let wakeTrail = [];
let time = 0;
let sinking = false, sinkTimer = 0;

let startX = 0, startZ = 45;  // set by selectLocation()
bx = startX; bz = startZ;

// Wind shifts
setInterval(() => {
  if (windPaused) return;
  windDir += (Math.random() - 0.5) * 40;
  windSpd = 8 + Math.random() * 10;
}, 30000);

// Controls
document.addEventListener('keydown', e => {
  keys[e.key] = true;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) e.preventDefault();
  if(e.key === ' ' || e.code === 'Space') { e.preventDefault(); togglePause(); }
});
document.addEventListener('keyup', e => { keys[e.key] = false; });

function togglePause() {
  paused = !paused;
  document.getElementById('pause-overlay').style.display = paused ? 'block' : 'none';
  const btn = document.getElementById('mobile-pause');
  if (btn) btn.textContent = paused ? '▶' : '⏸';
}

// Stat tooltip bubbles
document.getElementById('stats').addEventListener('click', function(e) {
  const tip = e.target.closest('.stat-tip');
  if (!tip) return;
  const text = tip.dataset.tip;
  if (!text) return;
  const tooltip = document.getElementById('stat-tooltip');
  const rect = tip.getBoundingClientRect();
  tooltip.textContent = text;
  tooltip.style.display = 'block';
  tooltip.style.top = (rect.bottom + 4) + 'px';
  tooltip.style.right = '16px';
  clearTimeout(tooltip._timer);
  tooltip._timer = setTimeout(() => tooltip.style.display = 'none', 2500);
});

// Touch
let touchStart = null;
renderer.domElement.addEventListener('touchstart', e => { touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY }; });
renderer.domElement.addEventListener('touchmove', e => {
  if (!touchStart) return;
  const dx = e.touches[0].clientX - touchStart.x;
  keys['ArrowRight'] = dx > 15;
  keys['ArrowLeft'] = dx < -15;
  e.preventDefault();
}, { passive: false });
renderer.domElement.addEventListener('touchend', () => { keys['ArrowLeft'] = keys['ArrowRight'] = false; touchStart = null; });

function angleToWind() {
  let a = ((bhdg - windDir) % 360 + 360) % 360;
  if (a > 180) a = 360 - a;
  return a;
}

function sailSpeed() {
  // Ocean drops can hand ye a Gust in a Bottle — a flat multiplier on whatever
  // the hull would otherwise make. In irons (0) it still returns 0, as it should.
  const boost = (typeof puSpeedMult === 'function') ? puSpeedMult() : 1;
  if (motorMode || selectedBoat === 'slideout') {
    return throttle / 100 * 8 * boost; // max 8 knots under power
  }
  const a = angleToWind();
  const folk = selectedBoat === 'stelmo';
  if (a < 30) return 0;
  if (a < 60) return windSpd * (folk ? 0.7 : 0.6) * boost;
  if (a < 120) return windSpd * (folk ? 0.95 : 0.9) * boost;
  if (a < 150) return windSpd * (folk ? 0.9 : 1.0) * boost;
  return windSpd * (folk ? 0.6 : 0.7) * boost;
}

function toggleDriveMode() {
  if (selectedBoat === 'stelmo') return;
  motorMode = !motorMode;
  const btn = document.getElementById('drive-mode-toggle');
  const panel = document.getElementById('throttle-panel');
  if (motorMode) {
    btn.innerHTML = '&#9881; Motoring';
    btn.classList.add('motor');
    panel.style.display = 'flex';
  } else {
    btn.innerHTML = '&#9973; Sailing';
    btn.classList.remove('motor');
    panel.style.display = 'none';
    throttle = 0;
    document.getElementById('throttle-slider').value = 0;
    document.getElementById('throttle-val').textContent = '0%';
  }
  // The rest of the bottom-right corner has to be re-docked around the panel
  // appearing or vanishing. Its own tick is only once a second.
  syncBottomHud();
}

function updateThrottle(val) {
  throttle = parseInt(val);
  document.getElementById('throttle-val').textContent = throttle + '%';
}

// ─── Bottom HUD docking ─────────────────────────────────────────────────────
// Four things want the bottom of a phone screen: the minimap (bottom-left,
// 220px of a 411px Pixel 8A), the throttle tower, the sail/motor toggle and the
// pause button. WHICH of them are up depends on the vessel — a motor-only hull
// has no toggle, a sailboat has no throttle till she's motoring — so the corner
// is measured and docked rather than hardcoded. The last hardcoded offset in
// here (the rack's old bottom:250px) is exactly what buried the power-up tiles
// behind the throttle on a Pixel 8A.
function syncBottomHud() {
  const tp  = document.getElementById('throttle-panel');
  const dmt = document.getElementById('drive-mode-toggle');
  const pz  = document.getElementById('mobile-pause');
  if (!tp) return;
  const vis = el => el && getComputedStyle(el).display !== 'none';

  // With no toggle beneath it the throttle takes the corner itself, instead of
  // floating 44px above nothing.
  const want = vis(dmt) ? '60px' : '16px';
  // Only write when it actually changes: a MutationObserver below watches this
  // very attribute, and an unconditional write would re-trigger itself forever.
  if (tp.style.bottom !== want) tp.style.bottom = want;

  // Order matters: the rack docks off the throttle's measured top, and pause
  // docks off whatever ends up beside it — including the rack. Throttle, then
  // rack, then pause, or pause reads last frame's rack. puSyncRack calls
  // dockPause itself at the end of its own tick, so picking up a power-up --
  // which widens the row and moves its left edge -- re-docks the button too.
  if (typeof puSyncRack === 'function') puSyncRack();
  dockPause();
}

function dockPause() {
  const tp  = document.getElementById('throttle-panel');
  const dmt = document.getElementById('drive-mode-toggle');
  const pz  = document.getElementById('mobile-pause');
  const vis = el => el && getComputedStyle(el).display !== 'none';
  if (vis(pz)) {
    // Park pause left of whatever holds the corner — but never on the minimap,
    // which owns the bottom-left corner and was wearing the button on its own
    // corner at every phone width. If it won't fit between the two, leave it
    // centred where it has always been rather than shove it somewhere worse.
    //
    // Only things sharing the button's own strip of screen count. Take every
    // right-hand panel and a wide desktop pushes pause 250px inboard to dodge a
    // rack sitting well above it; ignore the rack entirely and on a sailboat —
    // no throttle, so the rack drops to deck level — pause docks straight into
    // the tiles. So: measure the band, then only mind what is standing in it.
    const pr = pz.getBoundingClientRect();
    let edge = window.innerWidth;
    [tp, dmt, document.getElementById('pu-rack')].forEach(el => {
      if (!vis(el)) return;
      const r = el.getBoundingClientRect();
      if (r.bottom <= pr.top || r.top >= pr.bottom) return;   // different band
      edge = Math.min(edge, r.left);
    });
    const mm = document.getElementById('leaflet-minimap');
    const mapRight = vis(mm) ? mm.getBoundingClientRect().right : 0;
    const right = Math.round(window.innerWidth - edge + 10);
    const left  = window.innerWidth - right - (pz.offsetWidth || 48);
    if (edge < window.innerWidth && left >= mapRight + 8) {
      pz.style.left = 'auto'; pz.style.right = right + 'px'; pz.style.transform = 'none';
    } else {
      pz.style.left = '50%'; pz.style.right = 'auto'; pz.style.transform = 'translateX(-50%)';
    }
  }
}
window.syncBottomHud = syncBottomHud;
window.dockPause = dockPause;

// A dozen call sites across tiles/boatbuilder/save/passout poke these two
// panels' inline display directly when the vessel changes. Watch the attribute
// rather than chase every one of them and miss the next one added.
(function () {
  ['throttle-panel', 'drive-mode-toggle'].forEach(id => {
    const el = document.getElementById(id);
    if (el) new MutationObserver(() => syncBottomHud())
      .observe(el, { attributes: true, attributeFilter: ['style'] });
  });
  window.addEventListener('resize', syncBottomHud);
  syncBottomHud();
})();

function getPointOfSail(a) {
  if (a < 30) return 'In Irons';
  if (a < 60) return 'Close Hauled';
  if (a < 120) return 'Beam Reach';
  if (a < 150) return 'Broad Reach';
  return 'Running';
}

// Cross product + nearest distance for point (px,pz) vs open chain
function crossAtNearest(px, pz, chain) {
  let bestDist = Infinity, bestSeg = 0;
  for (let i = 0; i < chain.length - 1; i++) {
    const [x1, z1] = chain[i], [x2, z2] = chain[i+1];
    const dx = x2-x1, dz = z2-z1, len2 = dx*dx + dz*dz;
    if (len2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((px-x1)*dx + (pz-z1)*dz) / len2));
    const d = Math.hypot(px-(x1+t*dx), pz-(z1+t*dz));
    if (d < bestDist) { bestDist = d; bestSeg = i; }
  }
  const [x1, z1] = chain[bestSeg], [x2, z2] = chain[bestSeg+1];
  return { cross: (x2-x1)*(pz-z1) - (z2-z1)*(px-x1), dist: bestDist };
}

// Populated dynamically after coastline loads
// Each entry: {chain:[[wx,wz],...], closed:bool, sign:number}
// closed=true → island (point-in-poly); closed=false → mainland open coast (cross-product)
let COAST_CHAINS = [];
let ROCKS = [];       // [{x,z,r},...] — rocks near shore

// Beyond this distance (world units) from any coast segment → definitely open water
// 1 unit = 5m, so 40 units = 200m — enough to catch shore without false-positives mid-bay
const COAST_INFLUENCE_DIST = 40;

