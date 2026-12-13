// ─── Boat (1973 Fuji 35 Ketch) ─────────────────────────────────────────────
const boatGroup = new THREE.Group();

// Hull — white fiberglass, ketch is beamier than a sloop
const hullShape = new THREE.Shape();
hullShape.moveTo(0, -0.45);
hullShape.lineTo(2.6, 0);
hullShape.lineTo(0, 0.45);
hullShape.lineTo(-1.9, 0.38);
hullShape.quadraticCurveTo(-2.4, 0, -1.9, -0.38);
hullShape.closePath();
const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
  depth: 0.8, curveSegments: 24, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.06, bevelSegments: 5
});
hullGeo.computeVertexNormals();
const hullMat = new THREE.MeshPhongMaterial({ color: 0xf4f0e8, shininess: 80 }); // white fiberglass
const hull = new THREE.Mesh(hullGeo, hullMat);
hull.rotation.x = Math.PI / 2;
hull.position.y = 0.4;
hull.castShadow = true;
boatGroup.add(hull);

// Teak rubbing strake
const strakeGeo = new THREE.BoxGeometry(4.8, 0.07, 0.07);
const strakeMat = new THREE.MeshPhongMaterial({ color: 0x7a5020 });
const strakePort = new THREE.Mesh(strakeGeo, strakeMat);
strakePort.position.set(0.1, 0.6, 0.41);
boatGroup.add(strakePort);
const strakeStbd = strakePort.clone();
strakeStbd.position.z = -0.41;
boatGroup.add(strakeStbd);

// Cabin (longer for 35-footer)
const cabinGeo = new THREE.BoxGeometry(1.8, 0.55, 0.65);
const cabinMat = new THREE.MeshPhongMaterial({ color: 0xece8dc });
const cabin = new THREE.Mesh(cabinGeo, cabinMat);
cabin.position.set(-0.1, 1.05, 0);
cabin.castShadow = true;
boatGroup.add(cabin);

// Teak handrails on cabin
const railGeo = new THREE.BoxGeometry(1.6, 0.05, 0.05);
const railL = new THREE.Mesh(railGeo, strakeMat);
railL.position.set(-0.1, 1.38, 0.35);
boatGroup.add(railL);
const railR = railL.clone(); railR.position.z = -0.35;
boatGroup.add(railR);

const mastMat = new THREE.MeshPhongMaterial({ color: 0xc8b880 }); // anodized alloy

// Main mast (forward, taller)
const mastGeo = new THREE.CylinderGeometry(0.05, 0.08, 6.0, 16);
const mast = new THREE.Mesh(mastGeo, mastMat);
mast.position.set(0.5, 3.75, 0);
mast.castShadow = true;
boatGroup.add(mast);

// Spreaders on main mast
const spreadGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.2, 12);
const spreadMat = new THREE.MeshPhongMaterial({ color: 0xc8b880 });
const spreader = new THREE.Mesh(spreadGeo, spreadMat);
spreader.rotation.z = Math.PI / 2;
spreader.position.set(0.5, 4.5, 0);
boatGroup.add(spreader);

// Main sail group
const sailGroup = new THREE.Group();
sailGroup.position.set(0.5, 1.0, 0);

const sailShape = new THREE.Shape();
sailShape.moveTo(0, 0);
sailShape.lineTo(0, 4.7);
sailShape.lineTo(-2.0, 0.4);
sailShape.closePath();
const sailGeo = new THREE.ShapeGeometry(sailShape);
const sailMat = new THREE.MeshPhongMaterial({
  color: 0xf0ede0, side: THREE.DoubleSide,
  transparent: true, opacity: 0.93, shininess: 15
});
const sail = new THREE.Mesh(sailGeo, sailMat);
sailGroup.add(sail);
boatGroup.add(sailGroup);

// Main boom
const boomGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.1, 12);
const boom = new THREE.Mesh(boomGeo, mastMat);
boom.rotation.z = Math.PI / 2;
boom.position.set(-1.05, 0, 0);
sailGroup.add(boom);

// Mizzen mast (aft, shorter — defines the ketch)
const mizzenMastGeo = new THREE.CylinderGeometry(0.04, 0.06, 3.8, 16);
const mizzenMast = new THREE.Mesh(mizzenMastGeo, mastMat);
mizzenMast.position.set(-1.3, 2.55, 0);
boatGroup.add(mizzenMast);

// Mizzen sail group
const mizzenGroup = new THREE.Group();
mizzenGroup.position.set(-1.3, 1.0, 0);

const mizzenShape = new THREE.Shape();
mizzenShape.moveTo(0, 0);
mizzenShape.lineTo(0, 2.9);
mizzenShape.lineTo(-1.2, 0.3);
mizzenShape.closePath();
const mizzenGeo = new THREE.ShapeGeometry(mizzenShape);
const mizzen = new THREE.Mesh(mizzenGeo, sailMat);
mizzenGroup.add(mizzen);
boatGroup.add(mizzenGroup);

// Mizzen boom
const mzBoomGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.3, 12);
const mzBoom = new THREE.Mesh(mzBoomGeo, mastMat);
mzBoom.rotation.z = Math.PI / 2;
mzBoom.position.set(-0.65, 0, 0);
mizzenGroup.add(mzBoom);

// Wake particles
const wakeGeo = new THREE.BufferGeometry();
const WAKE_COUNT = 60;
const wakePositions = new Float32Array(WAKE_COUNT * 3);
wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
const wakeMat = new THREE.PointsMaterial({ color: 0x8ab8d4, size: 0.3, transparent: true, opacity: 0.5 });
const wake = new THREE.Points(wakeGeo, wakeMat);
scene.add(wake);

// Beer suds particles
const SUDS_COUNT = 120;
const sudsData = []; // {x,y,z,vx,vy,vz,life,maxLife}
const sudsPositions = new Float32Array(SUDS_COUNT * 3);
const sudsGeo = new THREE.BufferGeometry();
sudsGeo.setAttribute('position', new THREE.BufferAttribute(sudsPositions, 3));
const sudsMat = new THREE.PointsMaterial({ color: 0xfff8d0, size: 0.55, transparent: true, opacity: 0.9, depthWrite: false });
const sudsParticles = new THREE.Points(sudsGeo, sudsMat);
scene.add(sudsParticles);

function spawnSuds(cx, cz) {
  sudsData.length = 0;
  for (let i = 0; i < SUDS_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.08 + Math.random() * 0.22;
    sudsData.push({
      x: cx + (Math.random()-0.5)*2,
      y: 1.2 + Math.random()*0.8,
      z: cz + (Math.random()-0.5)*2,
      vx: Math.cos(angle)*speed,
      vy: 0.06 + Math.random()*0.12,
      vz: Math.sin(angle)*speed,
      life: 1.0,
      decay: 0.012 + Math.random()*0.01
    });
  }
}

function updateSuds() {
  let alive = 0;
  for (let i = 0; i < sudsData.length; i++) {
    const p = sudsData[i];
    if (p.life <= 0) { sudsPositions[i*3]=1e6; sudsPositions[i*3+1]=1e6; sudsPositions[i*3+2]=1e6; continue; }
    p.life -= p.decay;
    p.vy -= 0.003; // gravity
    p.x += p.vx; p.y += p.vy; p.z += p.vz;
    sudsPositions[i*3]   = p.x;
    sudsPositions[i*3+1] = p.y;
    sudsPositions[i*3+2] = p.z;
    alive++;
  }
  let maxLife = 0;
  for (let i = 0; i < sudsData.length; i++) if (sudsData[i].life > maxLife) maxLife = sudsData[i].life;
  sudsMat.opacity = maxLife * 0.9;
  sudsGeo.attributes.position.needsUpdate = true;
}

// Clanking glasses sound via Web Audio
function playCheers() {
  try {
    // One context for the life of the page — a fresh one per collision leaks
    // and browsers cap how many can exist at once.
    const ctx = playCheers._ac ||
      (playCheers._ac = new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    // Two glass tink pings
    [0, 0.08].forEach(delay => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1800 + Math.random()*400, now + delay);
      osc.frequency.exponentialRampToValueAtTime(600, now + delay + 0.4);
      gain.gain.setValueAtTime(0.35, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.5);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + delay); osc.stop(now + delay + 0.5);
    });
    // Frothy crowd cheer — noise burst
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * (1 - i/data.length);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.08, now); ng.gain.exponentialRampToValueAtTime(0.001, now+0.4);
    const bpf = ctx.createBiquadFilter(); bpf.type='bandpass'; bpf.frequency.value=800; bpf.Q.value=0.8;
    noise.connect(bpf); bpf.connect(ng); ng.connect(ctx.destination);
    noise.start(now); noise.stop(now+0.4);
  } catch(e) {}
}

scene.add(boatGroup);

// ─── Jimmy's Boat (1963 JJ Taylor ex-RCMP Cabin Cruiser) ───────────────────
const jimmyGroup = new THREE.Group();

// Hull — wide, flat powerboat. Navy blue ex-government paint.
const jHullShape = new THREE.Shape();
jHullShape.moveTo(0, -0.55);
jHullShape.lineTo(2.8, 0);
jHullShape.lineTo(0, 0.55);
jHullShape.lineTo(-1.6, 0.5);
jHullShape.quadraticCurveTo(-2.1, 0, -1.6, -0.5);
jHullShape.closePath();
const jHullGeo = new THREE.ExtrudeGeometry(jHullShape, {
  depth: 0.95, curveSegments: 24, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.07, bevelSegments: 5
});
jHullGeo.computeVertexNormals();
const jHullMat = new THREE.MeshPhongMaterial({ color: 0x1a2a45, shininess: 90 }); // navy
const jHull = new THREE.Mesh(jHullGeo, jHullMat);
jHull.rotation.x = Math.PI / 2;
jHull.position.y = 0.47;
jimmyGroup.add(jHull);

// White waterline stripe
const jStripeGeo = new THREE.BoxGeometry(5.0, 0.08, 0.08);
const jStripeMat = new THREE.MeshPhongMaterial({ color: 0xf0f0f0 });
const jStripeP = new THREE.Mesh(jStripeGeo, jStripeMat);
jStripeP.position.set(0.2, 0.75, 0.48);
jimmyGroup.add(jStripeP);
const jStripeS = jStripeP.clone(); jStripeS.position.z = -0.48;
jimmyGroup.add(jStripeS);

// Main cabin / forward house — varnished mahogany brightwork over the navy
// hull, the way the ex-RCMP JJ Taylors were finished. She is NOT white.
//
// Flat colour was tried twice and rejected both times: an untextured box reads
// as painted plastic at any brown, and the values that stayed dark enough not
// to look terracotta collapsed into a near-black slab. The wood is therefore a
// procedural plank-and-grain texture — the carvel seams are what actually sell
// it as brightwork, not the hue.
//
// Values were sampled off a photo of the real boat (varnish mean #b37740) and
// then solved against the real light rig in ftyc-scene.js by headless render:
//   · The sun is warm (0xfff4d6) at 1.4 and lifts a brown hard, so the base is
//     kept below the point where the sunlit face blows out to orange — measured
//     at 0% clipped pixels, where a brighter base clipped ~10%.
//   · The ambient is BLUE (0x2a5a7a), which gives a brown almost nothing, so
//     the shaded side otherwise goes grey-green. The emissive is a warm floor
//     to hold the wood colour out of the sun, not a glow — safe because the rig
//     is STATIC, there is no day/night cycle to make it luminesce.
function makeMahoganyTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2415'; g.fillRect(0, 0, 256, 128);
  // Grain — fine horizontal streaks of varying warmth
  for (let i = 0; i < 400; i++) {
    const y = Math.random() * 128;
    const w = 20 + Math.random() * 236;
    const x = Math.random() * 256 - w * 0.3;
    const t = Math.random();
    const r = 46 + t * 34, gg = 28 + t * 22, b = 15 + t * 14;
    g.strokeStyle = 'rgba(' + (r|0) + ',' + (gg|0) + ',' + (b|0) + ',' + (0.12 + Math.random() * 0.3) + ')';
    g.lineWidth = 0.6 + Math.random() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w*0.3, y + 1.6, x + w*0.6, y - 1.6, x + w, y); g.stroke();
  }
  // Plank seams — the deckhouse is carvel-planked, four courses to the side
  for (let p = 1; p < 4; p++) {
    const y = p * 32;
    g.strokeStyle = 'rgba(10,5,2,0.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
    g.strokeStyle = 'rgba(86,58,34,0.30)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, y + 2); g.lineTo(256, y + 2); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}
const jCabinGeo = new THREE.BoxGeometry(2.2, 0.85, 0.95);
const jCabinMat = new THREE.MeshPhongMaterial({ map: makeMahoganyTexture(), specular: 0x4a3a24, shininess: 60, emissive: 0x25160d });
const jCabin = new THREE.Mesh(jCabinGeo, jCabinMat);
jCabin.position.set(0.0, 1.2, 0);
jimmyGroup.add(jCabin);

// Wheelhouse top
const jWheelGeo = new THREE.BoxGeometry(1.1, 0.55, 0.85);
const jWheel = new THREE.Mesh(jWheelGeo, jCabinMat);
jWheel.position.set(0.1, 1.93, 0);
jimmyGroup.add(jWheel);

// Teak rubrail
const jRailGeo = new THREE.BoxGeometry(5.2, 0.08, 0.08);
const jRailMat = new THREE.MeshPhongMaterial({ color: 0x7a5020 });
const jRailP = new THREE.Mesh(jRailGeo, jRailMat);
jRailP.position.set(0, 0.92, 0.49);
jimmyGroup.add(jRailP);
const jRailS = jRailP.clone(); jRailS.position.z = -0.49;
jimmyGroup.add(jRailS);

// No spar of any kind. She is a 1963 JJ Taylor motor cruiser — the tallest
// thing aboard is now the wheelhouse roof at y=2.205, and that is the point:
// from any distance a vertical pole on a hull reads as a rig, and this boat has
// never had one. The old VHF pole was 2.8 long with its tip at y=4.5, standing
// 2.3 clear of the roof against the ketch's own 6.0 mast — near half a rig.
// Shortening it to a 1.1 whip was not enough; it is gone. The real boat does
// carry a whip and a stub radar arch, so if she ever wants one back, step it on
// the roof at y≈2.4 and keep it under ~0.5 so it stays gear, not a mast.

// ─── Beer. It is never not aboard. ───────────────────────────────────────────
// Jimmy always packs a cooler — ftyc-encounter.js keys friend/foe off exactly
// that, and his branch there returns true unconditionally. This is that cooler
// made visible: a static child of jimmyGroup, built once, never toggled,
// removed or hidden by any code path. If ye can see Slide Out, ye can see the
// beer. Sat on the aft deck abaft the cabin (cabin ends x=-1.1, transom
// x=-2.1), on the sheer line the rubrail marks at y=0.92, and inboard of the
// hull sides which have closed to z=+/-0.51 that far aft.
const jBeer = new THREE.Group();
jBeer.position.set(-1.45, 0.92, 0);

// Cooler. The red gets the same warm-emissive treatment as the walnut cabin:
// the scene ambient is BLUE (0x2a5a7a) and gives a saturated red nothing, so
// the shaded face would otherwise go near-black.
const jCoolBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.62, 0.34, 0.46),
  new THREE.MeshPhongMaterial({ color: 0xb32127, shininess: 40, emissive: 0x2e0809 })
);
jCoolBody.position.set(0, 0.17, -0.10);
jBeer.add(jCoolBody);

const jCoolLid = new THREE.Mesh(
  new THREE.BoxGeometry(0.66, 0.09, 0.50),
  new THREE.MeshPhongMaterial({ color: 0xf2f2ee, shininess: 60 })
);
jCoolLid.position.set(0, 0.385, -0.10);
jBeer.add(jCoolLid);

// A couple of cold ones stood up on deck beside it. Amber glass with a gold
// cap — small, but they are what sells the cooler as a cooler up close.
const jBottleMat = new THREE.MeshPhongMaterial({ color: 0x8a4b12, shininess: 95, emissive: 0x2a1405 });
const jCapMat    = new THREE.MeshPhongMaterial({ color: 0xd8b23a, shininess: 100 });
function jMakeBottle(x, z) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.20, 10), jBottleMat);
  body.position.y = 0.10;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, 0.10, 8), jBottleMat);
  neck.position.y = 0.25;
  g.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 8), jCapMat);
  cap.position.y = 0.311;
  g.add(cap);
  g.position.set(x, 0, z);
  return g;
}
jBeer.add(jMakeBottle(-0.16, 0.30));
jBeer.add(jMakeBottle(0.02, 0.33));
jBeer.add(jMakeBottle(0.19, 0.28));

jimmyGroup.add(jBeer);

scene.add(jimmyGroup);

// ─── Sparky's Boat (1946 Nordic Folkboat — "St. Elmo") ────────────────────
const sparkyGroup = new THREE.Group();

const sHullShape = new THREE.Shape();
sHullShape.moveTo(0, -0.35);
sHullShape.lineTo(2.2, 0);
sHullShape.lineTo(0, 0.35);
sHullShape.lineTo(-1.5, 0.3);
sHullShape.quadraticCurveTo(-1.9, 0, -1.5, -0.3);
sHullShape.closePath();
const sHullGeo = new THREE.ExtrudeGeometry(sHullShape, {
  depth: 0.7, curveSegments: 24, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.05, bevelSegments: 5
});
sHullGeo.computeVertexNormals();
const sHullMat = new THREE.MeshPhongMaterial({ color: 0x1a4a2a, shininess: 70 });
const sHull = new THREE.Mesh(sHullGeo, sHullMat);
sHull.rotation.x = Math.PI / 2;
sHull.position.y = 0.35;
sparkyGroup.add(sHull);

const sStripeMat = new THREE.MeshPhongMaterial({ color: 0x7a5020 });
const sStripeP = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.06, 0.06), sStripeMat);
sStripeP.position.set(0.05, 0.5, 0.32);
sparkyGroup.add(sStripeP);
const sStripeS = sStripeP.clone(); sStripeS.position.z = -0.32;
sparkyGroup.add(sStripeS);

const sCoamMat = new THREE.MeshPhongMaterial({ color: 0x5a3018 });
const sCoamP = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.06), sCoamMat);
sCoamP.position.set(-0.4, 0.72, 0.28);
sparkyGroup.add(sCoamP);
const sCoamS = sCoamP.clone(); sCoamS.position.z = -0.28;
sparkyGroup.add(sCoamS);

const sDeck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.6), new THREE.MeshPhongMaterial({ color: 0x5a3018 }));
sDeck.position.set(0.9, 0.65, 0);
sparkyGroup.add(sDeck);

const sMastMat = new THREE.MeshPhongMaterial({ color: 0xc0a860 });
const sMast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 5.5, 16), sMastMat);
sMast.position.set(0.3, 3.4, 0);
sMast.castShadow = true;
sparkyGroup.add(sMast);

const sSpreader = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 12), sMastMat);
sSpreader.rotation.z = Math.PI / 2;
sSpreader.position.set(0.3, 4.2, 0);
sparkyGroup.add(sSpreader);

const sSailGroup = new THREE.Group();
sSailGroup.position.set(0.3, 0.85, 0);
const sSailShape = new THREE.Shape();
sSailShape.moveTo(0, 0);
sSailShape.lineTo(0, 4.3);
sSailShape.lineTo(-1.8, 0.3);
sSailShape.closePath();
const sSailMat = new THREE.MeshPhongMaterial({
  color: 0xe8e0c8, side: THREE.DoubleSide,
  transparent: true, opacity: 0.91, shininess: 12
});
sSailGroup.add(new THREE.Mesh(new THREE.ShapeGeometry(sSailShape), sSailMat));
sparkyGroup.add(sSailGroup);

const sBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 12), sMastMat);
sBoom.rotation.z = Math.PI / 2;
sBoom.position.set(-0.95, 0, 0);
sSailGroup.add(sBoom);

const sTiller = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.0, 12), new THREE.MeshPhongMaterial({ color: 0x5a3018 }));
sTiller.rotation.z = Math.PI / 2;
sTiller.position.set(-1.4, 0.62, 0);
sparkyGroup.add(sTiller);

scene.add(sparkyGroup);

// ─── Boat Name Labels ──────────────────────────────────────────────────────
function makeNameLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = 'bold 28px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 8, 256, 48);
  ctx.fillStyle = '#f0e8c8';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.0, 1.0, 1.0);
  return sprite;
}

const amphiLabel = makeNameLabel('Amphitrite');
amphiLabel.position.set(0, 7.5, 0);
boatGroup.add(amphiLabel);

const slideLabel = makeNameLabel('Slide Out');
slideLabel.position.set(0, 5.5, 0);
jimmyGroup.add(slideLabel);

const sparkyLabel = makeNameLabel('St. Elmo');
sparkyLabel.position.set(0, 6.5, 0);
sparkyGroup.add(sparkyLabel);

// Jimmy's patrol waypoints in open ocean south of bay
const jimmyWaypoints = [
  [35, 68], [10, 80], [-20, 85], [-40, 72], [-5, 65]
];
let jimmyWpIdx = 0;
let jx = 0, jz = 70, jhdg = 270, jspd = 2.5;

// Sparky's patrol waypoints — different route
const sparkyWaypoints = [
  [-30, 55], [15, 45], [40, 60], [5, 75], [-25, 70]
];
let sparkyWpIdx = 0;
let sx = -10, sz = 55, shdg = 180, sspd = 3.0;

