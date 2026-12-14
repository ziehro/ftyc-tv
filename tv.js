// FTYC TV: the Chromecast's side. The phone stays the helm and sends the world ~10 times a second
// over urn:x-cast:xyz.driftwest.ftyc; this page redraws it with the game's own sea, coast, terrain
// and boats, from a wide landscape chase-cam. World units are the game's (5 m, z+ = south).
'use strict';
const NS = 'urn:x-cast:xyz.driftwest.ftyc';
const $ = id => document.querySelector('#' + id);
const TV = {
  live: false, locKey: '', cam: 'chase',
  b: null, j: null, s: null,                 // targets [x,z,hdg,(spd,sink)]
  pb: { x: 0, z: 0, h: 0, spd: 0 }, pj: null, ps: null,
  lurk: new Map(), wind: [220, 12], gold: null, last: 0, sinkT: 0,
};
const clock = new THREE.Clock();
let tvTime = 0, orbit = 0;

// ---- helpers ----
const lerpAng = (a, b, k) => { let d = ((b - a) % 360 + 540) % 360 - 180; return (a + d * k + 360) % 360; };
function pose(group, x, z, h, base, amp, tt) {
  const w = x * 0.06 + z * 0.08 + tt * 1.2;
  group.position.set(x, base + Math.sin(w) * amp, z);
  group.rotation.set(Math.cos(w * 1.1) * 0.03, -(h - 90) * Math.PI / 180, Math.sin(w * 0.7) * 0.05);
}
function setStatus(t) { $('status').textContent = t || ''; $('status').style.opacity = t ? 1 : 0; }
let msgTO = null;
function banner(text) {
  const el = $('banner'); el.textContent = text; el.classList.add('on');
  clearTimeout(msgTO); msgTO = setTimeout(() => el.classList.remove('on'), 4200);
}

// ---- other captains' boats (the phone's lurkers / yacht club) ----
const BUILDERS = { Puffin: 'dinghy', Draken: 'dragon' };
function lurkerMesh(name, yacht) {
  let mesh = null;
  try {
    if (yacht && typeof buildYacht === 'function') mesh = buildYacht(0xffffff);
    else if (name === 'Amphitrite') { mesh = boatGroup.clone(); scene.add(mesh); }
    else if (name === 'Slide Out') { mesh = jimmyGroup.clone(); scene.add(mesh); }
    else if (name === 'St. Elmo') { mesh = sparkyGroup.clone(); scene.add(mesh); }
    else {
      const u = (typeof UNLOCKABLE_BOATS !== 'undefined') && UNLOCKABLE_BOATS.find(b => b.name === name);
      const fn = u && { dinghy: buildDinghy, dragon: buildDragon, trawler: buildTrawler, catamaran: buildCatamaran, junk: buildJunk }[u.id];
      mesh = fn ? fn(u.color) : buildYacht(0xdddddd);
    }
  } catch (e) { mesh = boatGroup.clone(); scene.add(mesh); }
  if (!mesh.parent) scene.add(mesh);
  mesh.children.filter(c => c.isSprite).forEach(c => mesh.remove(c));
  const label = makeNameLabel(yacht ? '⚓ ' + name : name);
  label.position.set(0, 6.5, 0);
  mesh.add(label);
  mesh.visible = true;
  return mesh;
}
function syncLurkers(list) {
  const seen = new Set();
  (list || []).forEach(([key, x, z, name, yacht]) => {
    key = String(key); seen.add(key);
    let L = TV.lurk.get(key);
    if (!L) { L = { mesh: lurkerMesh(name, !!yacht), x, z, h: 0, tx: x, tz: z }; TV.lurk.set(key, L); }
    const dx = x - L.tx, dz = z - L.tz;
    if (dx * dx + dz * dz > 0.0004) L.th = (Math.atan2(dz, dx) * 180 / Math.PI + 90 + 360) % 360;
    L.tx = x; L.tz = z;
  });
  for (const [key, L] of TV.lurk) {
    if (seen.has(key)) continue;
    scene.remove(L.mesh); TV.lurk.delete(key);
  }
}

// ---- the voyage ----
function startVoyage(m) {
  const loc = m.loc || {};
  const key = [(+loc.lat).toFixed(5), (+loc.lng).toFixed(5), m.boat].join(',');
  selectedBoat = m.boat || 'amphitrite';
  $('place').textContent = loc.name || 'Open water';
  $('captain').textContent = m.captain ? 'Captain ' + m.captain : '';
  if (key === TV.locKey) return;
  TV.locKey = key;
  if (m.custom) { try { localStorage.setItem(CUSTOM_BOAT_KEY, JSON.stringify(m.custom)); } catch (e) {} }
  if (selectedBoat === 'custom' && m.custom && typeof buildCustomBoatMesh === 'function') {
    if (_customBoatMesh) scene.remove(_customBoatMesh);
    _customBoatMesh = buildCustomBoatMesh(m.custom);
    if (!_customBoatMesh.parent) scene.add(_customBoatMesh);
  }
  for (const [, L] of TV.lurk) scene.remove(L.mesh);
  TV.lurk.clear();
  LOCATIONS.push({ name: loc.name || 'Open water', desc: 'TV', lat: +loc.lat, lng: +loc.lng, radiusM: 1500, spawn: { x: 0, z: 0, hdg: +loc.hdg || 180 } });
  selectLocation(LOCATIONS.length - 1);
  setStatus('🗺 Charting the coast…');
}

function onFrame(m) {
  TV.last = performance.now();
  if (m.b) { if (!TV.b) { TV.pb.x = m.b[0]; TV.pb.z = m.b[1]; TV.pb.h = m.b[2]; } TV.b = m.b; }
  if (m.j) { if (!TV.pj) TV.pj = { x: m.j[0], z: m.j[1], h: m.j[2] }; TV.j = m.j; }
  if (m.s) { if (!TV.ps) TV.ps = { x: m.s[0], z: m.s[1], h: m.s[2] }; TV.s = m.s; }
  if (m.w) TV.wind = m.w;
  if (m.g != null && m.g !== TV.gold) { TV.gold = m.g; $('gold').textContent = '🪙 ' + m.g; }
  if ('l' in m) syncLurkers(m.l);
}

function onMsg(m) {
  if (!m || !m.t) return;
  TV.lastMsg = Date.now();
  switch (m.t) {
    case 'hi': TV.live = true; $('idle').classList.add('gone'); startVoyage(m); if (m.cam) TV.cam = m.cam; break;
    case 'f': onFrame(m); break;
    case 'msg': banner(String(m.text || '').slice(0, 90)); break;
    case 'cam': TV.cam = m.cam || 'chase'; break;
    case 'bye': if (TV.bye) TV.bye(2); break;
    case 'menu': TV.live = false; $('idle').classList.remove('gone'); $('idleMsg').textContent = 'Pick a spot and a boat on your phone'; break;
  }
}

// ---- render loop ----
let lastChecks = 0, camX = 0, camZ = 0, camInit = false;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  tvTime += dt;
  time = tvTime;                                   // the game's own wave clock
  oceanMat.uniforms.time.value = tvTime;
  const now = Date.now();
  if (TV.live && now - lastChecks > 1500 && LOCATIONS.length > 3) {
    lastChecks = now;
    ensureNearbyTiles();
    if (_firstTileLoaded) { maybeRebuildTerrain(); setStatus(''); }
  }
  if (!TV.b) { renderer.render(scene, camera); return; }

  const k = 1 - Math.pow(0.0005, dt);              // ~ smooth catch-up to the 10 Hz feed
  const P = TV.pb;
  P.x += (TV.b[0] - P.x) * k; P.z += (TV.b[1] - P.z) * k; P.h = lerpAng(P.h, TV.b[2], k); P.spd = TV.b[3] || 0;
  bx = P.x; bz = P.z; bhdg = P.h; bspd = P.spd;   // terrain + tiles follow the game globals
  if (TV.j) { const J = TV.pj; J.x += (TV.j[0] - J.x) * k; J.z += (TV.j[1] - J.z) * k; J.h = lerpAng(J.h, TV.j[2], k); jx = J.x; jz = J.z; jhdg = J.h; }
  if (TV.s) { const S = TV.ps; S.x += (TV.s[0] - S.x) * k; S.z += (TV.s[1] - S.z) * k; S.h = lerpAng(S.h, TV.s[2], k); sx = S.x; sz = S.z; shdg = S.h; }
  if (TV.b[2] != null && TV.wind) { windDir = TV.wind[0]; windSpd = TV.wind[1]; }

  const pGroup = getPlayerBoatGroup();
  const ai1 = (selectedBoat === 'amphitrite' || selectedBoat === 'custom' || _unlockableMeshes[selectedBoat]) ? jimmyGroup : boatGroup;
  const ai2 = selectedBoat === 'stelmo' ? jimmyGroup : sparkyGroup;
  ocean.position.x = bx; ocean.position.z = bz;
  skyMesh.position.x = bx; skyMesh.position.z = bz;

  // wake
  wakeTrail.unshift({ x: bx, z: bz });
  if (wakeTrail.length > WAKE_COUNT) wakeTrail.pop();
  const wPos = wakeGeo.attributes.position;
  wakeTrail.forEach((p, i) => { const sp = i * 0.04; wPos.setXYZ(i, p.x + Math.sin(i * 0.5) * sp, 0.05, p.z + Math.cos(i * 0.8) * sp * 0.5); });
  wPos.needsUpdate = true;
  wakeMat.opacity = Math.min(bspd / 5, 0.6);

  if (TV.b[4]) {                                    // sinking
    TV.sinkT = Math.min(TV.sinkT + dt / 3, 1);
    pGroup.position.set(bx, 0.4 - TV.sinkT * 4.5, bz);
    pGroup.rotation.set(TV.sinkT * 0.4, -(bhdg - 90) * Math.PI / 180, TV.sinkT * 1.4);
  } else { TV.sinkT = 0; pose(pGroup, bx, bz, bhdg, 0.4, 0.15, tvTime); }
  try { const twa = angleToWind(); const yaw = twa < 90 ? -0.7 : 0.35; sailGroup.rotation.y = yaw; mizzenGroup.rotation.y = yaw * 0.8; } catch (e) {}
  if (TV.pj) pose(ai1, jx, jz, jhdg, 0.42, 0.1, tvTime);
  if (TV.ps) pose(ai2, sx, sz, shdg, 0.38, 0.12, tvTime);
  for (const [, L] of TV.lurk) {
    L.x += (L.tx - L.x) * k; L.z += (L.tz - L.z) * k;
    if (L.th != null) L.h = lerpAng(L.h, L.th, k * 0.5);
    pose(L.mesh, L.x, L.z, L.h, 0.42, 0.1, tvTime);
  }
  if (typeof updateSuds === 'function') updateSuds();

  // camera: chase (behind + above), high (tactical), orbit (slow cinematic circle)
  if (!camInit) { camX = bx; camZ = bz; camInit = true; }
  camX += (bx - camX) * Math.min(1, dt * 4); camZ += (bz - camZ) * Math.min(1, dt * 4);
  const hr = (bhdg - 90) * Math.PI / 180;
  let a, dist, hgt, look = 0.5;
  if (TV.cam === 'high') { a = hr + Math.PI; dist = 36; hgt = 24; look = 0; }
  else if (TV.cam === 'orbit') { orbit += dt * 0.12; a = orbit; dist = 32; hgt = 9; }
  else { a = hr + Math.PI; dist = 24; hgt = 8; }
  camera.position.set(camX + Math.cos(a) * dist, hgt + 0.4, camZ + Math.sin(a) * dist);
  camera.lookAt(bx + Math.cos(hr) * (TV.cam === 'chase' ? 6 : 0), 0.4 + look, bz + Math.sin(hr) * (TV.cam === 'chase' ? 6 : 0));

  // HUD
  const kn = bspd.toFixed(1);
  if ($('spd').textContent !== kn) $('spd').textContent = kn;
  $('hdg').textContent = String(Math.round(bhdg)).padStart(3, '0') + '°';
  $('wind').textContent = Math.round(windSpd) + ' kn from ' + Math.round(windDir) + '°';
  $('hud').classList.toggle('stale', performance.now() - TV.last > 3000);
  renderer.render(scene, camera);
}

// ---- start ----
function boot() {
  camera.fov = 55; camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);                       // a Chromecast's GPU is no phone: 1080p at 1x
  landMode = 'natural';
  [boatGroup, jimmyGroup, sparkyGroup].forEach(g => g.visible = true);
  // name labels read from the couch: half again as big
  scene.traverse(o => { if (o.isSprite) o.scale.set(6, 1.5, 1); });
  const _mk = makeNameLabel; makeNameLabel = t => { const sp = _mk(t); sp.scale.set(6, 1.5, 1); return sp; };
  requestAnimationFrame(frame);
  const params = new URLSearchParams(location.search);
  if (window.cast && cast.framework && !params.has('demo')) {
    const rc = cast.framework.CastReceiverContext.getInstance();
    rc.addCustomMessageListener(NS, ev => { try { onMsg(typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data); } catch (e) { console.error(e); } });
    // No phone left → count down and close, so the Chromecast goes back to its home screen.
    let byeT = null, byeTick = null;
    const cancelBye = () => { clearTimeout(byeT); clearInterval(byeTick); byeT = byeTick = null; };
    const bye = secs => {
      cancelBye();
      let left = secs;
      const show = () => { $('idleMsg').textContent = left > 0 ? 'Phone disconnected · closing in ' + left + ' s' : 'Closing…'; };
      TV.live = false; $('idle').classList.remove('gone'); show();
      byeTick = setInterval(() => { left--; show(); }, 1000);
      byeT = setTimeout(() => { cancelBye(); try { rc.stop(); } catch (e) { window.close(); } }, secs * 1000);
    };
    TV.bye = bye;
    rc.addEventListener(cast.framework.system.EventType.SENDER_DISCONNECTED, ev => {
      let n = 0; try { n = rc.getSenders().length; } catch (e) { }
      if (n > 0) return;
      bye(ev && ev.reason === 'requested_by_sender' ? 3 : 60);
    });
    rc.addEventListener(cast.framework.system.EventType.SENDER_CONNECTED, () => {
      if (byeT) { cancelBye(); $('idleMsg').textContent = 'Start sailing on your phone'; }
    });
    // Phone still connected but nothing sent for 15 min (forgotten in a pocket): close too.
    setInterval(() => { if (!byeT && Date.now() - (TV.lastMsg || TV.started) > 15 * 60e3) bye(30); }, 30e3);
    TV.started = Date.now();
    const o = new cast.framework.CastReceiverOptions();
    o.disableIdleTimeout = true;
    o.skipPlayersLoad = true;
    o.customNamespaces = { [NS]: cast.framework.system.MessageType.JSON };
    rc.start(o);
  } else if (params.has('demo')) {
    // Browser preview: a lap of Maple Bay with Slide Out tagging along and a yacht off the bow.
    const lat = 48.8120, lng = -123.5985;
    onMsg({ t: 'hi', loc: { name: 'Maple Bay (demo)', lat, lng, hdg: 180 }, boat: params.get('boat') || 'amphitrite', captain: 'Demo', cam: params.get('cam') || 'chase' });
    let t = 0;
    setInterval(() => {
      t += 0.1;
      const r = 60, x = Math.cos(t * 0.05) * r, z = Math.sin(t * 0.05) * r + 20;
      const h = ((t * 0.05) * 180 / Math.PI + 180) % 360;
      onMsg({ t: 'f', b: [x, z, h, 5.2, 0], j: [x - 25, z + 10, h], s: [-80, 40, 90], w: [220, 12], g: 140,
        l: [['y1', 40 + t, -30, 'Regatta Royale', 1]] });
      if (Math.abs(t % 15) < 0.1) onMsg({ t: 'msg', text: '🏴‍☠️ First to chart these waters' });
    }, 100);
  }
}
boot();
