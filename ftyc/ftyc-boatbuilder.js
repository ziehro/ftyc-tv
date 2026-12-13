// ─── Boat Builder & Unlockable Fleet ─────────────────────────────────────────
const CUSTOM_BOAT_KEY = 'ftyc_custom_boat';

const UNLOCKABLE_BOATS = [
  {
    id: 'dinghy', name: 'Puffin', type: 'Laser Dinghy', year: '2020',
    desc: 'Nimble single-hander. Quick to tack.',
    unlock: { type: 'rank', rank: 'Able Seaman', xp: 150 },
    speed: { sail: 5.5, motor: 0 }, hasSail: true, hasMotor: false,
    color: 0xcc2222
  },
  {
    id: 'dragon', name: 'Draken', type: 'Viking Faering', year: '~900',
    desc: 'Norse coastal raider. Oar-powered with a square sail.',
    unlock: { type: 'rank', rank: 'Bosun', xp: 350 },
    speed: { sail: 6, motor: 0 }, hasSail: true, hasMotor: false,
    color: 0x5a3018
  },
  {
    id: 'trawler', name: 'Mabel', type: 'Grand Banks Trawler', year: '1978',
    desc: 'Slow and steady displacement hull. Great fuel range.',
    unlock: { type: 'beaches', count: 10 },
    speed: { sail: 0, motor: 6 }, hasSail: false, hasMotor: true,
    color: 0xf0f0f0
  },
  {
    id: 'catamaran', name: 'Zephyr', type: 'Hobie 16 Catamaran', year: '1969',
    desc: 'Twin-hulled screamer. Flies a hull at speed.',
    unlock: { type: 'rank', rank: 'Captain', xp: 1800 },
    speed: { sail: 9, motor: 0 }, hasSail: true, hasMotor: false,
    color: 0x2277cc
  },
  {
    id: 'junk', name: 'Jade Wind', type: 'Chinese Junk', year: '~1400',
    desc: 'Batten-rigged with watertight compartments. Iconic silhouette.',
    unlock: { type: 'rank', rank: 'Admiral of the Black', xp: 5000 },
    speed: { sail: 7, motor: 0 }, hasSail: true, hasMotor: false,
    color: 0x8b0000
  }
];

function isBoatUnlocked(boat) {
  if (!GAME) return false;
  if (boat.unlock.type === 'rank') return GAME.xp >= boat.unlock.xp;
  if (boat.unlock.type === 'beaches') return (GAME.beachesVisited || []).length >= boat.unlock.count;
  return false;
}

// ─── 3D Mesh Builders ───────────────────────────────────────────────────────

function buildDinghy(color) {
  const g = new THREE.Group();
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.22); hs.lineTo(1.4, 0); hs.lineTo(0, 0.22);
  hs.lineTo(-0.9, 0.18); hs.quadraticCurveTo(-1.1, 0, -0.9, -0.18); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.4, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.03 }),
    new THREE.MeshPhongMaterial({ color, shininess: 90 })
  );
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.25; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 4.0, 6), new THREE.MeshPhongMaterial({ color: 0xcccccc }));
  mast.position.set(0.2, 2.3, 0); g.add(mast);
  const ss = new THREE.Shape(); ss.moveTo(0,0); ss.lineTo(0,3.5); ss.lineTo(-1.3,0.2); ss.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(ss), new THREE.MeshPhongMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  sail.position.set(0.2, 0.6, 0.01); g.add(sail);
  scene.add(g); g.visible = false;
  return g;
}

function buildDragon(color) {
  const g = new THREE.Group();
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.35); hs.lineTo(2.8, 0); hs.lineTo(0, 0.35);
  hs.lineTo(-2.0, 0.28); hs.quadraticCurveTo(-2.5, 0, -2.0, -0.28); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.04 }),
    new THREE.MeshPhongMaterial({ color, shininess: 40 })
  );
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.3; g.add(hull);
  // Stem post (dragon head)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.8, 6), new THREE.MeshPhongMaterial({ color: 0x3a2010 }));
  stem.position.set(2.5, 1.2, 0); stem.rotation.z = -0.4; g.add(stem);
  // Square sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 4.5, 6), new THREE.MeshPhongMaterial({ color: 0x6a4020 }));
  mast.position.set(0.3, 2.6, 0); g.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), new THREE.MeshPhongMaterial({ color: 0x6a4020 }));
  yard.rotation.z = Math.PI / 2; yard.position.set(0.3, 3.8, 0); g.add(yard);
  const sailGeo = new THREE.PlaneGeometry(2.0, 2.5);
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshPhongMaterial({ color: 0xc8a060, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  sail.position.set(0.3, 2.8, 0); g.add(sail);
  scene.add(g); g.visible = false;
  return g;
}

function buildTrawler(color) {
  const g = new THREE.Group();
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.5); hs.lineTo(2.5, 0); hs.lineTo(0, 0.5);
  hs.lineTo(-1.8, 0.45); hs.quadraticCurveTo(-2.3, 0, -1.8, -0.45); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.06 }),
    new THREE.MeshPhongMaterial({ color, shininess: 70 })
  );
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.45; g.add(hull);
  // Wheelhouse
  const wh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.85), new THREE.MeshPhongMaterial({ color: 0xf8f4e8 }));
  wh.position.set(-0.2, 1.3, 0); g.add(wh);
  // Flybridge
  const fb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.15, 0.9), new THREE.MeshPhongMaterial({ color: 0xf0ede0 }));
  fb.position.set(-0.1, 1.88, 0); g.add(fb);
  // Antenna
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 2.5, 5), new THREE.MeshPhongMaterial({ color: 0xd0d0d0 }));
  ant.position.set(-0.1, 3.0, 0); g.add(ant);
  // Blue waterline
  const wl = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 0.08), new THREE.MeshPhongMaterial({ color: 0x1a3a6a }));
  wl.position.set(0.1, 0.65, 0.45); g.add(wl);
  const wl2 = wl.clone(); wl2.position.z = -0.45; g.add(wl2);
  scene.add(g); g.visible = false;
  return g;
}

function buildCatamaran(color) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhongMaterial({ color, shininess: 90 });
  for (const side of [-0.6, 0.6]) {
    const hs = new THREE.Shape();
    hs.moveTo(0, -0.12); hs.lineTo(2.2, 0); hs.lineTo(0, 0.12);
    hs.lineTo(-1.5, 0.1); hs.quadraticCurveTo(-1.8, 0, -1.5, -0.1); hs.closePath();
    const hull = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hs, { depth: 0.35, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.02 }),
      hullMat
    );
    hull.rotation.x = Math.PI / 2; hull.position.set(0, 0.2, side); g.add(hull);
  }
  // Trampoline
  const tramp = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshPhongMaterial({ color: 0x333333, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
  tramp.rotation.x = -Math.PI / 2; tramp.position.set(0.2, 0.4, 0); g.add(tramp);
  // Mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 5.5, 6), new THREE.MeshPhongMaterial({ color: 0xcccccc }));
  mast.position.set(0.5, 3.1, 0); g.add(mast);
  // Mainsail
  const ss = new THREE.Shape(); ss.moveTo(0,0); ss.lineTo(0,4.8); ss.lineTo(-2.0,0.3); ss.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(ss), new THREE.MeshPhongMaterial({ color: 0xf0f0f0, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  sail.position.set(0.5, 0.8, 0.01); g.add(sail);
  scene.add(g); g.visible = false;
  return g;
}

function buildJunk(color) {
  const g = new THREE.Group();
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.4); hs.lineTo(2.4, 0); hs.lineTo(0, 0.4);
  hs.lineTo(-1.8, 0.35); hs.quadraticCurveTo(-2.2, 0, -1.8, -0.35); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.75, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.05 }),
    new THREE.MeshPhongMaterial({ color, shininess: 50 })
  );
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.35; g.add(hull);
  // Deckhouse
  const dh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.6), new THREE.MeshPhongMaterial({ color: 0x5a3018 }));
  dh.position.set(-0.5, 0.95, 0); g.add(dh);
  // Batten sails — 2 masts with horizontal battens
  const mastMat = new THREE.MeshPhongMaterial({ color: 0x5a3018 });
  const sailMat = new THREE.MeshPhongMaterial({ color: 0xc8a060, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  for (const mx of [0.6, -0.8]) {
    const h = mx > 0 ? 5.0 : 3.5;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 6), mastMat);
    mast.position.set(mx, h/2 + 0.5, 0); g.add(mast);
    const sw = mx > 0 ? 1.8 : 1.2;
    const sh = mx > 0 ? 3.5 : 2.5;
    const sailGeo = new THREE.PlaneGeometry(sw, sh);
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(mx - sw*0.3, sh/2 + 1.2, 0); g.add(sail);
    // Battens
    for (let b = 0; b < 4; b++) {
      const batten = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, sw, 4), mastMat);
      batten.rotation.z = Math.PI / 2;
      batten.position.set(mx - sw*0.3, 1.5 + b * sh/4, 0.02); g.add(batten);
    }
  }
  scene.add(g); g.visible = false;
  return g;
}

// ─── Yacht-Club boats (the enemy) ────────────────────────────────────────────
// FTYC = Fuck The Yacht Club. These are the big, fancy, gleaming-white private
// boats we love to hate — always foe, never share a beer, but their holds are fat
// with plunder for us fun-loving poor boaters. Two silhouettes: a stacked-deck
// motoryacht and a sport-fisher with a tuna tower.

function buildYacht(color) {
  const g = new THREE.Group();
  const white = new THREE.MeshPhongMaterial({ color: color || 0xffffff, shininess: 120 });
  const cream = new THREE.MeshPhongMaterial({ color: 0xf4f0e6, shininess: 90 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x16323f, shininess: 140, transparent: true, opacity: 0.85 });
  const trim  = new THREE.MeshPhongMaterial({ color: 0x1a2a4a, shininess: 80 });
  // Long sleek hull (bigger than the working fleet)
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.55); hs.lineTo(3.6, 0); hs.lineTo(0, 0.55);
  hs.lineTo(-2.6, 0.5); hs.quadraticCurveTo(-3.1, 0, -2.6, -0.5); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 1.0, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.07 }),
    white);
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.55; g.add(hull);
  // Waterline stripe
  const wl = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.1, 0.1), trim);
  wl.position.set(0.2, 0.75, 0.55); g.add(wl);
  const wl2 = wl.clone(); wl2.position.z = -0.55; g.add(wl2);
  // Main deckhouse (lower saloon)
  const d1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.95, 1.3), cream);
  d1.position.set(-0.1, 1.55, 0); g.add(d1);
  const g1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.34), glass);
  g1.position.set(0.0, 1.65, 0); g.add(g1);
  // Upper deck (bridge)
  const d2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 1.1), cream);
  d2.position.set(-0.3, 2.4, 0); g.add(d2);
  const g2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 1.14), glass);
  g2.position.set(-0.25, 2.48, 0); g.add(g2);
  // Radar arch + mast
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), new THREE.MeshPhongMaterial({ color: 0xd8d8d8 }));
  arch.position.set(-0.9, 3.2, 0); g.add(arch);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.18), white);
  radar.position.set(-0.9, 3.85, 0); g.add(radar);
  // Bow rail
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 5), new THREE.MeshPhongMaterial({ color: 0xcccccc }));
  rail.rotation.z = Math.PI / 2; rail.position.set(2.2, 1.15, 0); g.add(rail);
  scene.add(g); g.visible = false;
  return g;
}

function buildSportYacht(color) {
  const g = new THREE.Group();
  const white = new THREE.MeshPhongMaterial({ color: color || 0xf8f8f8, shininess: 110 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x123040, shininess: 140, transparent: true, opacity: 0.85 });
  const dark  = new THREE.MeshPhongMaterial({ color: 0x0d1830, shininess: 70 });
  const metal = new THREE.MeshPhongMaterial({ color: 0xcfcfcf });
  // Hull with a dark hullside
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.5); hs.lineTo(3.2, 0); hs.lineTo(0, 0.5);
  hs.lineTo(-2.3, 0.45); hs.quadraticCurveTo(-2.8, 0, -2.3, -0.45); hs.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: 0.95, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.06 }),
    white);
  hull.rotation.x = Math.PI / 2; hull.position.y = 0.5; g.add(hull);
  const hullSide = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.5, 0.06), dark);
  hullSide.position.set(0.1, 0.55, 0.5); g.add(hullSide);
  const hullSide2 = hullSide.clone(); hullSide2.position.z = -0.5; g.add(hullSide2);
  // Cabin forward
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.2), white);
  cab.position.set(0.4, 1.4, 0); g.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.24), glass);
  win.position.set(0.5, 1.5, 0); g.add(win);
  // Tuna tower (tall open-frame tower — signature of a sportfisher)
  const towerMat = metal;
  for (const lx of [-0.1, 0.9]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 5), towerMat);
    leg.position.set(lx, 2.7, 0.4); g.add(leg);
    const leg2 = leg.clone(); leg2.position.z = -0.4; g.add(leg2);
  }
  const towerTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.0), white);
  towerTop.position.set(0.4, 4.0, 0); g.add(towerTop);
  const outrigL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.0, 4), towerMat);
  outrigL.rotation.z = 0.5; outrigL.position.set(0.2, 2.6, 0.9); g.add(outrigL);
  const outrigR = outrigL.clone(); outrigR.rotation.z = -0.5; outrigR.position.z = -0.9; g.add(outrigR);
  scene.add(g); g.visible = false;
  return g;
}

// Snob fleet — names/captains for the yacht-club raid targets. `sport:true`
// draws the sport-fisher hull; otherwise the stacked-deck motoryacht.
const YACHT_CLUB = [
  { name: 'Liquid Asset',   captain: 'Commodore Bathgate', sport: false, color: 0xffffff },
  { name: 'Trust Fund',     captain: 'a trust-fund heir',  sport: false, color: 0xf6f2ea },
  { name: 'Overdraft',      captain: 'a hedge-fund shark', sport: true,  color: 0xf8f8f8 },
  { name: 'Sea Señor',      captain: 'a monocled toff',    sport: false, color: 0xfffdf5 },
  { name: 'Reel Estate',    captain: 'a smug developer',   sport: true,  color: 0xf2f2f2 },
  { name: 'Wet Dividend',   captain: 'the club treasurer', sport: false, color: 0xfaf7ee },
];

// ─── Build meshes on load ────────────────────────────────────────────────────
const _unlockableMeshes = {};

function initUnlockableBoats() {
  _unlockableMeshes.dinghy = buildDinghy(0xcc2222);
  _unlockableMeshes.dragon = buildDragon(0x5a3018);
  _unlockableMeshes.trawler = buildTrawler(0xf0f0f0);
  _unlockableMeshes.catamaran = buildCatamaran(0x2277cc);
  _unlockableMeshes.junk = buildJunk(0x8b0000);
  // Add name labels
  for (const boat of UNLOCKABLE_BOATS) {
    const mesh = _unlockableMeshes[boat.id];
    if (mesh) {
      const label = makeNameLabel(boat.name);
      label.position.set(0, boat.id === 'dinghy' ? 5 : boat.id === 'catamaran' ? 6.5 : 6, 0);
      mesh.add(label);
    }
  }
}

initUnlockableBoats();

// ─── Custom Boat Builder ─────────────────────────────────────────────────────

// Hull types. The first three (no `unlock`) are free from the start; the rest
// are earned the same way the unlockable fleet is (rank XP / beaches visited).
// `prop` decides whether a custom boat motors or sails; `speed` is its max kt.
const HULL_TYPES = [
  // ── Free starters — modelled on the three default boats ──
  { id: 'ketch',    name: 'Ketch',         desc: 'Amphitrite-style cruising ketch — main + mizzen', prop: 'sail',  speed: 6.5 },
  { id: 'cruiser',  name: 'Cabin Cruiser', desc: 'Slide Out-style ex-patrol motor cruiser',         prop: 'motor', speed: 7.5 },
  { id: 'folkboat', name: 'Folkboat',      desc: "St. Elmo — 1946 Nordic Folkboat sloop",           prop: 'sail',  speed: 6 },
  // ── Unlockables ──
  { id: 'sloop',    name: 'Sloop',      desc: 'Classic single-mast cruiser',          prop: 'sail',  speed: 6.5, unlock: { type: 'rank',    rank: 'Able Seaman', xp: 150 } },
  { id: 'cutter',   name: 'Cutter',     desc: 'Double-headsail coastal raider',       prop: 'sail',  speed: 6.8, unlock: { type: 'rank',    rank: 'Bosun', xp: 350 } },
  { id: 'skiff',    name: '14-ft Skiff',desc: 'Light open daysailer — quick and twitchy', prop: 'sail',  speed: 5.5, unlock: { type: 'beaches', count: 5 } },
  { id: 'catboat',  name: 'Catboat',    desc: 'Beamy single gaff sail, big cockpit',  prop: 'sail',  speed: 5.8, unlock: { type: 'rank',    rank: 'Bosun', xp: 350 } },
  { id: 'yawl',     name: 'Yawl',       desc: 'Small mizzen behind the rudder post',  prop: 'sail',  speed: 6.6, unlock: { type: 'rank',    rank: 'Captain', xp: 1800 } },
  { id: 'fishing',  name: 'Fishing Boat', desc: 'Workboat trawler — slow but tireless', prop: 'motor', speed: 6,   unlock: { type: 'beaches', count: 10 } },
  { id: 'schooner', name: 'Schooner',   desc: 'Two-masted fore-and-aft rig',          prop: 'sail',  speed: 7,   unlock: { type: 'rank',    rank: 'Admiral of the Black', xp: 5000 } },
];

function isHullUnlocked(h) {
  if (!h.unlock) return true;
  if (!GAME) return false;
  if (h.unlock.type === 'rank') return GAME.xp >= h.unlock.xp;
  if (h.unlock.type === 'beaches') return (GAME.beachesVisited || []).length >= h.unlock.count;
  return false;
}

function getHullType(id) {
  return HULL_TYPES.find(h => h.id === id) || HULL_TYPES[0];
}

const HULL_COLORS = [
  { name: 'White', hex: 0xf4f0e8 },
  { name: 'Navy', hex: 0x1a2a45 },
  { name: 'Racing Green', hex: 0x1a4a2a },
  { name: 'Burgundy', hex: 0x6a1a2a },
  { name: 'Sky Blue', hex: 0x4488bb },
  { name: 'Black', hex: 0x1a1a1a },
  { name: 'Teak', hex: 0x7a5020 },
  { name: 'Signal Red', hex: 0xcc2222 },
];

function buildCustomBoatMesh(config) {
  const g = new THREE.Group();
  const c = config.hullColor || 0xf4f0e8;
  const type = config.hullType || 'ketch';
  const small = (type === 'skiff' || type === 'folkboat');
  // Hull — slightly trimmer for the small boats
  const hs = new THREE.Shape();
  if (small) {
    hs.moveTo(0, -0.32); hs.lineTo(2.0, 0); hs.lineTo(0, 0.32);
    hs.lineTo(-1.4, 0.28); hs.quadraticCurveTo(-1.8, 0, -1.4, -0.28); hs.closePath();
  } else {
    hs.moveTo(0, -0.4); hs.lineTo(2.4, 0); hs.lineTo(0, 0.4);
    hs.lineTo(-1.7, 0.34); hs.quadraticCurveTo(-2.2, 0, -1.7, -0.34); hs.closePath();
  }
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hs, { depth: small ? 0.6 : 0.75, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.05, bevelSegments: 3 }),
    new THREE.MeshPhongMaterial({ color: c, shininess: 80 })
  );
  hull.rotation.x = Math.PI / 2; hull.position.y = small ? 0.32 : 0.38; g.add(hull);

  const mastMat = new THREE.MeshPhongMaterial({ color: 0xc8b880 });
  const sailMat = new THREE.MeshPhongMaterial({ color: 0xf0ede0, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
  // Sails sit slightly forward of the mast (small +Z offset) so they don't
  // z-fight or sit inside the mast cylinder, which made them appear absent.
  const SAIL_Z = 0.08;
  const triSail = (x, y, hgt, foot) => {
    const s = new THREE.Shape(); s.moveTo(0,0); s.lineTo(0,hgt); s.lineTo(-foot,0.3); s.closePath();
    const geo = new THREE.ShapeGeometry(s);
    const m = new THREE.Mesh(geo, sailMat);
    m.position.set(x, y, SAIL_Z); g.add(m); return m;
  };
  const addMast = (x, hgt) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, hgt, 8), mastMat);
    m.position.set(x, hgt/2 + 0.5, 0); g.add(m); return m;
  };
  const addCabin = () => {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.6), new THREE.MeshPhongMaterial({ color: 0xece8dc }));
    cabin.position.set(-0.1, 0.95, 0); g.add(cabin);
  };

  if (type === 'cruiser' || type === 'fishing') {
    // Motor boats — no rig. Wheelhouse + detail.
    const wh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.85),
      new THREE.MeshPhongMaterial({ color: type === 'fishing' ? 0xd8d0bc : 0xf8f4e8 }));
    wh.position.set(type === 'fishing' ? -0.3 : -0.1, 1.3, 0); g.add(wh);
    const fb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.15, 0.9), new THREE.MeshPhongMaterial({ color: 0xf0ede0 }));
    fb.position.set(-0.1, 1.88, 0); g.add(fb);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 2.5, 5), new THREE.MeshPhongMaterial({ color: 0xd0d0d0 }));
    ant.position.set(-0.1, 3.0, 0); g.add(ant);
    if (type === 'fishing') {
      // Boom/derrick over the aft deck
      const derrick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 3.4, 6), mastMat);
      derrick.position.set(0.3, 2.2, 0); g.add(derrick);
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), mastMat);
      boom.rotation.z = 0.5; boom.position.set(-0.7, 2.0, 0); g.add(boom);
    }
  } else if (type === 'ketch') {
    // Cabin first so the masts/sails layer cleanly on top in render order.
    addCabin();
    // Main mast forward, big mainsail.
    addMast(0.9, 5.6);
    triSail(0.9, 1.45, 4.0, 2.0);
    // Mizzen aft, shorter mast and a clearly visible smaller sail.
    addMast(-1.5, 4.0);
    triSail(-1.5, 1.2, 2.7, 1.2);
  } else if (type === 'yawl') {
    addMast(0.5, 5.5); triSail(0.5, 0.9, 4.3, 1.6);
    const miz = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.5, 6), mastMat);
    miz.position.set(-1.5, 1.8, 0); g.add(miz);   // mizzen — small, aft of rudder
    triSail(-1.5, 0.8, 1.8, 0.7);
    addCabin();
  } else if (type === 'schooner') {
    for (const [mx, h] of [[0.6, 5.0], [-0.6, 5.5]]) {
      addMast(mx, h); triSail(mx, 0.9, h - 1.5, 1.5);
    }
    addCabin();
  } else if (type === 'catboat') {
    addMast(1.7, 5.0); triSail(1.7, 0.85, 4.0, 2.4);   // single mast stepped right forward
    addCabin();
  } else if (type === 'skiff') {
    addMast(0.3, 4.0); triSail(0.3, 0.7, 3.1, 1.4);     // open boat, no cabin
  } else if (type === 'folkboat') {
    addMast(0.3, 5.0); triSail(0.3, 0.8, 4.0, 1.6);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.32, 0.5), new THREE.MeshPhongMaterial({ color: 0xece8dc }));
    ch.position.set(-0.3, 0.78, 0); g.add(ch);          // low coachroof
  } else { // sloop / cutter
    addMast(0.4, 5.5); triSail(0.4, 0.9, 4.3, 1.8);
    if (type === 'cutter') {
      const jib = new THREE.Shape(); jib.moveTo(0,0); jib.lineTo(-0.3,3.0); jib.lineTo(-1.2,0); jib.closePath();
      const jibSail = new THREE.Mesh(new THREE.ShapeGeometry(jib), sailMat);
      jibSail.position.set(1.6, 1.0, 0); g.add(jibSail);
    }
    addCabin();
  }

  // Rubbing strake
  const sl = small ? 3.6 : 4.4, sz = small ? 0.30 : 0.36, sy = small ? 0.48 : 0.55;
  const strake = new THREE.Mesh(new THREE.BoxGeometry(sl, 0.06, 0.06), new THREE.MeshPhongMaterial({ color: 0x7a5020 }));
  strake.position.set(0.05, sy, sz); g.add(strake);
  g.add(strake.clone()).position.set(0.05, sy, -sz);
  // Label
  const label = makeNameLabel(config.name || 'Custom Vessel');
  label.position.set(0, 7, 0); g.add(label);
  return g;
}

let _customBoatMesh = null;

function loadCustomBoat() {
  try {
    const raw = localStorage.getItem(CUSTOM_BOAT_KEY);
    if (raw) return JSON.parse(raw);
  } catch(e) {}
  return null;
}

function saveCustomBoat(config) {
  try { localStorage.setItem(CUSTOM_BOAT_KEY, JSON.stringify(config)); } catch(e) {}
}

// ─── Boat Builder UI ─────────────────────────────────────────────────────────

function openBoatBuilder() {
  const existing = loadCustomBoat();
  const overlay = document.createElement('div');
  overlay.id = 'boat-builder-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,8,20,0.95);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:#b8d4e8;';
  overlay.innerHTML = `
    <div style="background:rgba(0,20,35,0.95);border:1px solid #1a3a4a;border-radius:8px;padding:24px;max-width:420px;width:90%;">
      <h2 style="margin:0 0 16px;color:#e8d8a0;font-size:1.2rem;letter-spacing:0.1em;">⚓ Build Your Vessel</h2>
      <div style="margin-bottom:14px;">
        <label style="font-size:0.7rem;color:#7aafc8;text-transform:uppercase;letter-spacing:0.1em;">Vessel Name</label>
        <input id="bb-name" type="text" value="${existing ? existing.name : ''}" placeholder="Name your boat..." maxlength="20" autocomplete="off"
          style="display:block;width:100%;margin-top:4px;padding:8px;background:rgba(0,30,50,0.8);border:1px solid #1a3a4a;border-radius:4px;color:#e8d8a0;font-family:Georgia,serif;font-size:0.9rem;">
      </div>
      <div style="margin-bottom:14px;">
        <label style="font-size:0.7rem;color:#7aafc8;text-transform:uppercase;letter-spacing:0.1em;">Hull Type</label>
        <div id="bb-hulls" style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;"></div>
      </div>
      <div style="margin-bottom:14px;">
        <label style="font-size:0.7rem;color:#7aafc8;text-transform:uppercase;letter-spacing:0.1em;">Hull Color</label>
        <div id="bb-colors" style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;"></div>
      </div>
      <div style="display:flex;gap:10px;margin-top:18px;">
        <button id="bb-launch" style="flex:1;padding:10px;background:#2a7ab0;color:#fff;border:none;border-radius:6px;font-family:Georgia,serif;font-size:0.9rem;cursor:pointer;">Launch Vessel</button>
        <button onclick="closeBoatBuilder()" style="padding:10px 16px;background:rgba(255,255,255,0.1);color:#7aafc8;border:1px solid #1a3a4a;border-radius:6px;font-family:Georgia,serif;font-size:0.85rem;cursor:pointer;">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  let selHull = (existing && isHullUnlocked(getHullType(existing.hullType))) ? existing.hullType : 'ketch';
  let selColor = existing ? existing.hullColor : 0xf4f0e8;

  const hullDiv = document.getElementById('bb-hulls');
  HULL_TYPES.forEach(h => {
    const unlocked = isHullUnlocked(h);
    const btn = document.createElement('div');
    btn.className = 'bb-opt';
    btn.dataset.id = h.id;
    btn.style.cssText = 'padding:6px 12px;border:1px solid #1a3a4a;border-radius:4px;font-size:0.75rem;transition:border-color 0.2s;' +
      (unlocked ? 'cursor:pointer;' : 'cursor:default;opacity:0.4;');
    if (unlocked) {
      btn.textContent = h.name;
      btn.title = h.desc;
      if (h.id === selHull) btn.style.borderColor = '#e8d8a0';
      btn.onclick = () => {
        selHull = h.id;
        hullDiv.querySelectorAll('.bb-opt').forEach(b => { if (isHullUnlocked(getHullType(b.dataset.id))) b.style.borderColor = '#1a3a4a'; });
        btn.style.borderColor = '#e8d8a0';
      };
    } else {
      const req = h.unlock.type === 'rank' ? `${h.unlock.rank} · ${h.unlock.xp} XP` : `Visit ${h.unlock.count} beaches`;
      btn.textContent = `🔒 ${h.name}`;
      btn.title = `${h.desc} — unlock: ${req}`;
    }
    hullDiv.appendChild(btn);
  });

  const colorDiv = document.getElementById('bb-colors');
  HULL_COLORS.forEach(c => {
    const swatch = document.createElement('div');
    swatch.style.cssText = `width:28px;height:28px;border-radius:4px;cursor:pointer;border:2px solid ${c.hex === selColor ? '#e8d8a0' : '#1a3a4a'};background:#${c.hex.toString(16).padStart(6,'0')};transition:border-color 0.2s;`;
    swatch.title = c.name;
    swatch.onclick = () => {
      selColor = c.hex;
      colorDiv.querySelectorAll('div').forEach(s => s.style.borderColor = '#1a3a4a');
      swatch.style.borderColor = '#e8d8a0';
    };
    colorDiv.appendChild(swatch);
  });

  document.getElementById('bb-launch').onclick = () => {
    const name = document.getElementById('bb-name').value.trim() || 'Custom Vessel';
    const config = { name, hullType: selHull, hullColor: selColor };
    saveCustomBoat(config);
    if (_customBoatMesh) { scene.remove(_customBoatMesh); }
    _customBoatMesh = buildCustomBoatMesh(config);
    scene.add(_customBoatMesh);
    _customBoatMesh.visible = false;
    closeBoatBuilder();
    chooseBoat('custom');
  };
}

function closeBoatBuilder() {
  const ov = document.getElementById('boat-builder-overlay');
  if (ov) ov.remove();
}

// ─── Integrate with boat selection ───────────────────────────────────────────

const _origChooseBoat = chooseBoat;
chooseBoat = function(id) {
  // Hide all unlockable boats
  Object.values(_unlockableMeshes).forEach(m => m.visible = false);
  if (_customBoatMesh) _customBoatMesh.visible = false;

  if (UNLOCKABLE_BOATS.find(b => b.id === id)) {
    selectedBoat = id;
    document.getElementById('choose-vessel').style.display = 'none';
    document.getElementById('boat-cards-container').style.display = 'none';
    document.getElementById('spawn-select').style.display = 'block';
    document.querySelector('#spawn-select h2').textContent = 'Where do you want to sail?';
    buildSpawnCards();
    return;
  }

  if (id === 'custom') {
    selectedBoat = 'custom';
    document.getElementById('choose-vessel').style.display = 'none';
    document.getElementById('boat-cards-container').style.display = 'none';
    document.getElementById('spawn-select').style.display = 'block';
    document.querySelector('#spawn-select h2').textContent = 'Where do you want to sail?';
    buildSpawnCards();
    return;
  }

  _origChooseBoat(id);
};

// Override boat card display to add unlockable boats + builder
const _origInitLocation = initLocation;
initLocation = function() {
  _origInitLocation();
  const container = document.getElementById('boat-cards-container');
  if (!container) return;

  // Idempotent: drop any cards we injected on a previous run so repeated
  // initLocation() calls don't stack duplicate boats.
  container.querySelectorAll('[data-bb="1"]').forEach(el => el.remove());

  // Add unlockable boats
  UNLOCKABLE_BOATS.forEach(boat => {
    const unlocked = isBoatUnlocked(boat);
    const card = document.createElement('div');
    card.className = 'boat-card';
    if (!unlocked) {
      card.style.opacity = '0.4';
      card.style.cursor = 'default';
      card.style.border = '1px solid #333';
    } else {
      card.style.border = '1px solid #2a7ab0';
      card.onclick = () => chooseBoat(boat.id);
    }
    let lockText = '';
    if (!unlocked) {
      if (boat.unlock.type === 'rank') lockText = `<div class="byear" style="color:#e05050;">🔒 ${boat.unlock.rank} (${boat.unlock.xp} XP)</div>`;
      else if (boat.unlock.type === 'beaches') lockText = `<div class="byear" style="color:#e05050;">🔒 Visit ${boat.unlock.count} beaches</div>`;
    }
    card.innerHTML = `
      <div class="bname">${boat.name}</div>
      <div class="btype">${boat.type}</div>
      <div class="byear">${boat.year}${unlocked ? '' : ''}</div>
      ${lockText}
    `;
    card.dataset.bb = '1';
    container.appendChild(card);
  });

  // Add "Build Your Own" card
  const buildCard = document.createElement('div');
  buildCard.className = 'boat-card';
  buildCard.style.border = '1px solid #e8a040';
  buildCard.style.background = 'rgba(60,40,10,0.4)';
  const customBoat = loadCustomBoat();
  if (customBoat) {
    buildCard.onclick = () => chooseBoat('custom');
    buildCard.innerHTML = `
      <div class="bname" style="color:#e8d8a0;">⚓ ${customBoat.name}</div>
      <div class="btype">Custom ${HULL_TYPES.find(h => h.id === customBoat.hullType)?.name || 'Vessel'}</div>
      <div class="byear" style="font-size:0.6rem;cursor:pointer;color:#7aafc8;" onclick="event.stopPropagation();openBoatBuilder();">Edit vessel →</div>
    `;
  } else {
    buildCard.onclick = () => openBoatBuilder();
    buildCard.innerHTML = `
      <div class="bname" style="color:#e8d8a0;">🔨 Build Your Own</div>
      <div class="btype">Design a custom vessel</div>
    `;
  }
  buildCard.dataset.bb = '1';
  container.appendChild(buildCard);

  // Load custom boat mesh if exists
  if (customBoat && !_customBoatMesh) {
    _customBoatMesh = buildCustomBoatMesh(customBoat);
    scene.add(_customBoatMesh);
    _customBoatMesh.visible = false;
  }
};

// ─── Hook into animate loop for unlockable/custom boats ──────────────────────

function getPlayerBoatGroup() {
  if (selectedBoat === 'amphitrite') return boatGroup;
  if (selectedBoat === 'slideout') return jimmyGroup;
  if (selectedBoat === 'stelmo') return sparkyGroup;
  if (selectedBoat === 'custom' && _customBoatMesh) return _customBoatMesh;
  if (_unlockableMeshes[selectedBoat]) return _unlockableMeshes[selectedBoat];
  return boatGroup;
}

// Hide the floating name-label on whichever boat the player is riding; keep it
// on every other vessel. Label sprites are the only Sprites on these groups.
function updateActiveBoatLabels() {
  const active = getPlayerBoatGroup();
  const groups = [boatGroup, jimmyGroup, sparkyGroup, _customBoatMesh,
    ...Object.values(_unlockableMeshes)].filter(Boolean);
  groups.forEach(g => {
    g.children.forEach(c => { if (c.isSprite) c.visible = (g !== active); });
  });
}

// Patch the selectLocation to handle new boat types
const _origSelectLocation = selectLocation;
selectLocation = function(idx) {
  // Make all boats visible = false first
  Object.values(_unlockableMeshes).forEach(m => m.visible = false);
  if (_customBoatMesh) _customBoatMesh.visible = false;
  boatGroup.visible = true;
  jimmyGroup.visible = true;
  sparkyGroup.visible = true;

  _origSelectLocation(idx);

  // After location is set, show the right player boat
  if (_unlockableMeshes[selectedBoat]) {
    _unlockableMeshes[selectedBoat].visible = true;
    // Hide one of the default boats (replace Amphitrite)
    boatGroup.visible = (selectedBoat !== selectedBoat); // hide amphitrite
    boatGroup.visible = false; // player is on unlockable
  } else if (selectedBoat === 'custom' && _customBoatMesh) {
    _customBoatMesh.visible = true;
    boatGroup.visible = false;
  }

  // Set up motor/sail mode based on boat type
  const unlockable = UNLOCKABLE_BOATS.find(b => b.id === selectedBoat);
  if (unlockable) {
    if (unlockable.hasMotor && !unlockable.hasSail) {
      motorMode = true;
      throttle = 50;
      document.getElementById('drive-mode-toggle').style.display = 'none';
      document.getElementById('throttle-panel').style.display = 'flex';
    } else if (unlockable.hasSail && !unlockable.hasMotor) {
      motorMode = false;
      document.getElementById('drive-mode-toggle').style.display = 'none';
      document.getElementById('throttle-panel').style.display = 'none';
    }
  } else if (selectedBoat === 'custom') {
    const cb = loadCustomBoat();
    const hull = cb ? getHullType(cb.hullType) : null;
    if (hull && hull.prop === 'motor') {
      motorMode = true;
      throttle = 50;
      document.getElementById('drive-mode-toggle').style.display = 'none';
      document.getElementById('throttle-panel').style.display = 'flex';
    } else {
      motorMode = false;
      document.getElementById('drive-mode-toggle').style.display = 'none';
      document.getElementById('throttle-panel').style.display = 'none';
    }
  }

  updateActiveBoatLabels();
};

// Override sailSpeed to handle new boats
const _origSailSpeed = sailSpeed;
sailSpeed = function() {
  const unlockable = UNLOCKABLE_BOATS.find(b => b.id === selectedBoat);
  if (unlockable) {
    if (motorMode && unlockable.hasMotor) return throttle / 100 * unlockable.speed.motor;
    if (unlockable.hasSail) {
      const a = angleToWind();
      if (a < 30) return unlockable.speed.sail * 0.1;
      if (a < 60) return unlockable.speed.sail * 0.7;
      if (a < 120) return unlockable.speed.sail;
      if (a < 150) return unlockable.speed.sail * 0.85;
      return unlockable.speed.sail * 0.4;
    }
    return 0;
  }
  if (selectedBoat === 'custom') {
    const cb = loadCustomBoat();
    const hull = cb ? getHullType(cb.hullType) : HULL_TYPES[0];
    const maxSpd = hull.speed || 6.5;
    if (hull.prop === 'motor') return motorMode ? throttle / 100 * maxSpd : 0;
    const a = angleToWind();
    if (a < 30) return maxSpd * 0.1;
    if (a < 60) return maxSpd * 0.7;
    if (a < 120) return maxSpd;
    if (a < 150) return maxSpd * 0.85;
    return maxSpd * 0.4;
  }
  return _origSailSpeed();
};

// ─── Keep custom/unlockable drive-mode after tiles load ──────────────────────
// _releaseBoats() runs ~after tiles finish loading and re-applies the drive UI
// based on selectedBoat — but its else branch resets motorMode=false and shows
// the sail/motor toggle for ANY boat other than slideout/stelmo. That clobbers
// the motor-mode setup boatbuilder.js performs in selectLocation() for custom
// cabin cruisers, fishing boats, and motor-only unlockables (Mabel the
// trawler). Re-apply the right mode here, after the original runs.
if (typeof _releaseBoats === 'function') {
  const _origReleaseBoatsBB = _releaseBoats;
  _releaseBoats = function() {
    _origReleaseBoatsBB.apply(this, arguments);
    const dmt = document.getElementById('drive-mode-toggle');
    const tp  = document.getElementById('throttle-panel');
    if (!dmt || !tp) return;
    const unlockable = (typeof UNLOCKABLE_BOATS !== 'undefined')
      ? UNLOCKABLE_BOATS.find(b => b.id === selectedBoat) : null;
    if (unlockable) {
      if (unlockable.hasMotor && !unlockable.hasSail) {
        motorMode = true; throttle = 50;
        dmt.style.display = 'none'; tp.style.display = 'flex';
      } else if (unlockable.hasSail && !unlockable.hasMotor) {
        motorMode = false;
        dmt.style.display = 'none'; tp.style.display = 'none';
      }
    } else if (selectedBoat === 'custom') {
      const cb = loadCustomBoat();
      const hull = cb ? getHullType(cb.hullType) : null;
      if (hull && hull.prop === 'motor') {
        motorMode = true; throttle = 50;
        dmt.style.display = 'none'; tp.style.display = 'flex';
        const ts = document.getElementById('throttle-slider'); if (ts) ts.value = 50;
        const tv = document.getElementById('throttle-val'); if (tv) tv.textContent = '50%';
      } else {
        motorMode = false;
        dmt.style.display = 'none'; tp.style.display = 'none';
      }
    }
  };
}

// ─── Fire the injection ──────────────────────────────────────────────────────
// ftyc-tiles.js calls initLocation() at load — BEFORE this file is parsed — so
// the override above would otherwise never run and only the 3 hardcoded HTML
// boats would show. The boat-select screen is already in the DOM here, so run
// it once now to inject the unlockable fleet + Build Your Own card. The
// idempotency guard makes this safe if initLocation() is called again later.
initLocation();
