// ─── Terrain Tile Infrastructure (Mapzen Terrarium on AWS S3) ──────────────
const _terrainTileCache = {};

function latLngToTileXY(lat, lng, z) {
  const n = 1 << z;
  const x = Math.floor((lng + 180) / 360 * n);
  const latRad = lat * Math.PI / 180;
  const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  return [x, y];
}

function _loadTerrainImg(url, key) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, img.width, img.height);
      _terrainTileCache[key] = { data: d.data, w: img.width, h: img.height };
      resolve(_terrainTileCache[key]);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Prefer the Optiplex proxy: it serves an already-mirrored tile, or fetches it
// from AWS server-side and permanently caches it — so exploring builds the
// elevation database on the server. Fall back to AWS direct if the proxy is
// unreachable so the game still works offline of the Optiplex.
async function fetchTerrainTile(z, x, y) {
  const key = `${z}_${x}_${y}`;
  if (_terrainTileCache[key]) return _terrainTileCache[key];
  const proxyUrl = `https://driftwest.xyz/api/analytics/elev/${z}/${x}/${y}.png`;
  const awsUrl = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
  let tile = await _loadTerrainImg(proxyUrl, key);
  if (!tile) tile = await _loadTerrainImg(awsUrl, key);
  if (!tile) _terrainTileCache[key] = { empty: true }; // don't re-fetch dead tiles
  return _terrainTileCache[key];
}

function sampleElevation(lat, lng, z) {
  const n = 1 << z;
  const tx = Math.floor((lng + 180) / 360 * n);
  const latRad = lat * Math.PI / 180;
  const ty = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  const tile = _terrainTileCache[`${z}_${tx}_${ty}`];
  if (!tile || tile.empty) return 0;
  const xf = ((lng + 180) / 360 * n) - tx;
  const yf = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n) - ty;
  const px = Math.min(tile.w - 1, Math.max(0, Math.floor(xf * tile.w)));
  const py = Math.min(tile.h - 1, Math.max(0, Math.floor(yf * tile.h)));
  const idx = (py * tile.w + px) * 4;
  return (tile.data[idx] * 256 + tile.data[idx + 1] + tile.data[idx + 2] / 256) - 32768;
}

// World-Y of the rendered terrain surface at a lat/lng, matching the mesh math
// in buildTerrain (EXAG_FLOOR / VERT_EXAG). Returns 0 (sea level) where there's
// no data or the point is water. Used so props (beach flags, etc.) sit ON the
// terrain instead of getting buried when the ground rises above sea level.
function terrainHeightAt(lat, lng) {
  const VERT_EXAG = 1.3, EXAG_FLOOR = 200;
  const elev = sampleElevation(lat, lng, 10);
  if (!elev || elev <= 0) return 0;
  if (elev > EXAG_FLOOR) {
    return EXAG_FLOOR / M_PER_UNIT + (elev - EXAG_FLOOR) / M_PER_UNIT * VERT_EXAG;
  }
  return elev / M_PER_UNIT;
}
window.terrainHeightAt = terrainHeightAt;

function addCoast(entry) {
  return;
}

// ─── Natural terrain — sloped green shoreline with inland fill ──────────────
function addCoastNatural(entry) {
  const { chain, closed, sign: chainSign, isWater } = entry;
  const wallChain = closed ? [...chain, chain[0]] : chain;
  if (wallChain.length < 2) return;

  const noise = (x, z, s) => Math.abs(Math.sin(x * s * 0.137 + z * s * 0.311) * 43758.5453) % 1;

  const profile = [
    [0,   -0.4, 0.48, 0.44, 0.36],
    [1,    0.0, 0.44, 0.44, 0.32],
    [3,    0.2, 0.36, 0.46, 0.24],
    [7,    0.5, 0.24, 0.44, 0.18],
    [14,   0.8, 0.18, 0.40, 0.14],
    [25,   1.0, 0.14, 0.36, 0.11],
    [45,   1.2, 0.12, 0.32, 0.10],
    [70,   1.4, 0.10, 0.28, 0.08],
    [100,  1.5, 0.09, 0.26, 0.07],
  ];
  const ROWS = profile.length;

  const SMOOTH_W = 5;
  const normals = [];

  if (closed) {
    let cx = 0, cz = 0;
    for (const [x, z] of chain) { cx += x; cz += z; }
    cx /= chain.length; cz /= chain.length;
    const flip = isWater ? -1 : 1;
    for (let i = 0; i < wallChain.length; i++) {
      const [wx, wz] = wallChain[i];
      let nx = (cx - wx) * flip, nz = (cz - wz) * flip;
      const nl = Math.hypot(nx, nz) || 1;
      normals.push([nx / nl, nz / nl]);
    }
  } else {
    for (let i = 0; i < wallChain.length; i++) {
      let tx = 0, tz = 0, count = 0;
      for (let k = -SMOOTH_W; k <= SMOOTH_W; k++) {
        const j = Math.max(0, Math.min(wallChain.length - 1, i + k));
        const j2 = Math.max(0, Math.min(wallChain.length - 1, i + k + 1));
        if (j === j2) continue;
        const dx = wallChain[j2][0] - wallChain[j][0];
        const dz = wallChain[j2][1] - wallChain[j][1];
        const l = Math.hypot(dx, dz);
        if (l < 0.001) continue;
        tx += dx / l; tz += dz / l; count++;
      }
      if (count === 0) { normals.push([0, 1]); continue; }
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      normals.push([-chainSign * tz, chainSign * tx]);
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < normals.length - 1; i++) {
      const [px, pz] = normals[i - 1];
      const [cx, cz] = normals[i];
      const [nx, nz] = normals[i + 1];
      let sx = px * 0.25 + cx * 0.5 + nx * 0.25;
      let sz = pz * 0.25 + cz * 0.5 + nz * 0.25;
      const sl = Math.hypot(sx, sz) || 1;
      normals[i] = [sx / sl, sz / sl];
    }
  }

  const positions = [];
  const colors = [];

  for (let i = 0; i < wallChain.length; i++) {
    const [wx, wz] = wallChain[i];
    const [nx, nz] = normals[i];
    const n1 = noise(wx, wz, 1);
    const n2 = noise(wx, wz, 3);
    const n3 = noise(wx, wz, 7);

    for (let r = 0; r < ROWS; r++) {
      const [dist, baseH, cr, cg, cb] = profile[r];
      const d = dist + (r > 0 ? (n1 - 0.5) * dist * 0.15 : 0);
      const h = baseH + (r > 1 ? (n2 - 0.5) * baseH * 0.2 : 0);
      positions.push(wx + nx * d, h, wz + nz * d);
      colors.push(
        Math.max(0, cr + (n3-0.5)*0.04),
        Math.max(0, cg + (n1-0.5)*0.06),
        Math.max(0, cb + (n2-0.5)*0.03)
      );
    }
  }

  const indices = [];
  for (let i = 0; i < wallChain.length - 1; i++) {
    for (let r = 0; r < ROWS - 1; r++) {
      const v0 = i * ROWS + r, v1 = v0 + 1;
      const v2 = (i + 1) * ROWS + r, v3 = v2 + 1;
      indices.push(v0, v2, v1, v1, v2, v3);
    }
  }

  // Fill gaps at convex corners by adding fan triangles between back-row vertices
  // that diverge too far apart
  const lastRow = ROWS - 1;
  for (let i = 0; i < wallChain.length - 1; i++) {
    const v0 = i * ROWS + lastRow;
    const v1 = (i + 1) * ROWS + lastRow;
    const p0x = positions[v0*3], p0z = positions[v0*3+2];
    const p1x = positions[v1*3], p1z = positions[v1*3+2];
    const coastDist = Math.hypot(wallChain[i+1][0]-wallChain[i][0], wallChain[i+1][1]-wallChain[i][1]);
    const backDist = Math.hypot(p1x-p0x, p1z-p0z);
    // If back edge is much wider than coast edge, insert a fill triangle
    if (backDist > coastDist * 2.5 && backDist > 5) {
      const midIdx = positions.length / 3;
      positions.push((p0x+p1x)/2, Math.max(positions[v0*3+1], positions[v1*3+1]) + 1, (p0z+p1z)/2);
      const c0r = colors[v0*3], c0g = colors[v0*3+1], c0b = colors[v0*3+2];
      colors.push(c0r, c0g, c0b);
      // Connect mid-row too for seamless fill
      const vm0 = i * ROWS + lastRow - 1;
      const vm1 = (i + 1) * ROWS + lastRow - 1;
      indices.push(v0, v1, midIdx);
      indices.push(vm0, vm1, midIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'coastWall';
  scene.add(mesh);

  // Add an underwater skirt along the waterline to prevent gaps at water level
  const skirtPos = [], skirtCol = [], skirtIdx = [];
  for (let i = 0; i < wallChain.length; i++) {
    const [wx, wz] = wallChain[i];
    skirtPos.push(wx, -0.5, wz);
    skirtPos.push(wx, -6, wz);
    skirtCol.push(0.12, 0.15, 0.18);
    skirtCol.push(0.06, 0.08, 0.10);
  }
  for (let i = 0; i < wallChain.length - 1; i++) {
    const t = i * 2;
    skirtIdx.push(t, t+2, t+1, t+1, t+2, t+3);
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtCol, 3));
  skirtGeo.setIndex(skirtIdx);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  skirtMesh.name = 'coastWall';
  scene.add(skirtMesh);

  // Scatter trees along inland slopes
  const treeStep = Math.max(1, Math.floor(wallChain.length / 40));
  for (let i = 0; i < wallChain.length; i += treeStep) {
    const [wx, wz] = wallChain[i];
    const [nx, nz] = normals[i];
    const n = noise(wx, wz, 5);
    if (n < 0.2) continue;
    const count = 1 + Math.floor(n * 3);
    for (let t = 0; t < count; t++) {
      const td = 12 + noise(wx,wz,11+t) * 60;
      const treeH = 2.5 + noise(wx,wz,13+t) * 4;
      const tx = wx + nx*td + (noise(wx,wz,17+t)-0.5)*6;
      const tz = wz + nz*td + (noise(wx,wz,19+t)-0.5)*6;
      const baseY = 0.5 + td * 0.015;
      const tg = new THREE.ConeGeometry(0.5 + noise(wx,wz,23+t)*0.8, treeH, 5);
      const tm = new THREE.MeshLambertMaterial({ color: new THREE.Color(0x1a3a18).lerp(new THREE.Color(0x3a6030), noise(wx,wz,29+t)) });
      const tree = new THREE.Mesh(tg, tm);
      tree.name = 'coastWall';
      tree.position.set(tx, baseY + treeH/2, tz);
      scene.add(tree);
    }
  }
}

// ─── Rocky cliff — jagged 3-row geometry along each coast chain ──────────────
// entry: {chain:[[wx,wz],...], closed:bool}
function addCoastWalls(entry) {
  const { chain, closed } = entry;
  const wallChain = closed ? [...chain, chain[0]] : chain;

  // Deterministic noise from world position (no Math.random so same tile = same rocks)
  const noise = (x, z, s) => Math.abs(Math.sin(x * s * 0.137 + z * s * 0.311) * 43758.5453) % 1;

  // 3 rows per chain point: base (y=-1.5), mid-ledge (y=3-9), top (y=9-22)
  // Mid and top vertices offset slightly inward/outward for rough face
  const positions = [];
  const colors   = [];

  for (let i = 0; i < wallChain.length; i++) {
    const [wx, wz] = wallChain[i];
    const n1 = noise(wx, wz, 1);
    const n2 = noise(wx, wz, 3);
    const n3 = noise(wx, wz, 7);

    const midH = 0.3 + n1 * 0.7;     // ledge height: 0.3-1.0
    const topH = 0.8 + n2 * 1.2;     // cliff top: 0.8-2.0

    // Slight face offset — mid ledge juts outward, top recedes
    const midOff = (n1 - 0.5) * 1.8;
    const topOff = (n2 - 0.5) * 1.2;

    // Approximate outward normal (use segment direction when available)
    // Simple: offset in a fixed direction, sign from noise
    const ox = (n3 - 0.5) * 2;
    const oz = (n3 * 1.618 % 1 - 0.5) * 2;

    // Base (wet dark rock)
    positions.push(wx, -1.5, wz);
    colors.push(0.18 + n1 * 0.06, 0.15 + n1 * 0.04, 0.10 + n1 * 0.03);

    // Mid ledge (medium rock, varied)
    positions.push(wx + ox * midOff, midH, wz + oz * midOff);
    colors.push(0.38 + n2 * 0.14, 0.32 + n2 * 0.10, 0.22 + n2 * 0.08);

    // Top (lighter weathered rock)
    positions.push(wx + ox * topOff, topH, wz + oz * topOff);
    colors.push(0.52 + n3 * 0.18, 0.44 + n3 * 0.12, 0.30 + n3 * 0.10);
  }

  // Indices: lower quad (base→mid) and upper quad (mid→top) per segment
  const indices = [];
  for (let i = 0; i < wallChain.length - 1; i++) {
    const b0 = i*3, m0 = b0+1, t0 = b0+2;
    const b1 = b0+3, m1 = b0+4, t1 = b0+5;
    indices.push(b0, b1, m0,  m0, b1, m1);  // lower face
    indices.push(m0, m1, t0,  t0, m1, t1);  // upper face
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color',    new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const wall = new THREE.Mesh(geo, mat);
  wall.name = 'coastWall';
  scene.add(wall);

  // Scatter a few boulders at the cliff base along the chain
  const step = Math.max(1, Math.floor(wallChain.length / 30));
  for (let i = 0; i < wallChain.length - 1; i += step) {
    const [wx, wz] = wallChain[i];
    const n = noise(wx, wz, 5);
    const r = 0.6 + n * 1.4;
    const bg = new THREE.DodecahedronGeometry(r, 0);
    const bm = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.25 + n*0.1, 0.20 + n*0.08, 0.14 + n*0.06) });
    const boulder = new THREE.Mesh(bg, bm);
    boulder.name = 'coastWall';
    boulder.position.set(wx + (n-0.5)*2, r * 0.5, wz + (noise(wx,wz,9)-0.5)*2);
    boulder.rotation.y = n * Math.PI * 2;
    scene.add(boulder);
  }
}

function placeTrees() {
  scene.children.filter(o => o.name === 'tree').forEach(t => { t.geometry.dispose(); scene.remove(t); });
  if (!LOCATION) return;
  const wR = LOCATION.radiusM / M_PER_UNIT;
  for (let i = 0, placed = 0; placed < 80 && i < 3000; i++) {
    const tx = (Math.random() * 2 - 1) * wR;
    const tz = (Math.random() * 2 - 1) * wR;
    if (!isLandSide(tx, tz)) continue;
    const treeH = 2 + Math.random() * 3;
    const tg = new THREE.ConeGeometry(0.8 + Math.random(), treeH, 5);
    const tm = new THREE.MeshLambertMaterial({ color: new THREE.Color(0x1a3a18).lerp(new THREE.Color(0x3a6030), Math.random()) });
    const tree = new THREE.Mesh(tg, tm);
    tree.name = 'tree';
    tree.position.set(tx, treeH / 2 + 1, tz);
    scene.add(tree);
    placed++;
  }
}

// ─── Terrain heightmap (real elevation via Mapzen Terrarium tiles) ────────
let terrainGrid = null;

// Boat-follow state. The terrain is a ±RANGE mesh centred on a world point;
// as the player explores into uncharted territory we recentre it on the boat
// and rebuild (pulling+caching new elevation tiles on the Optiplex).
let _terrainCenter = null;        // {x,z} world units of the current mesh
let _terrainBuilding = false;
let _terrainPending = null;       // [x,z] queued while a build is in flight
let _terrainRebuildThresh = 0;    // world units the boat may drift before rebuild

async function buildTerrain(centerX, centerZ) {
  if (centerX == null) centerX = (typeof bx === 'number') ? bx : 0;
  if (centerZ == null) centerZ = (typeof bz === 'number') ? bz : 0;

  const isTopo = landMode === 'topo';
  const isNatural = landMode === 'natural';
  if (!isTopo && !isNatural) {
    scene.children.filter(o => o.name === 'terrainMesh')
      .forEach(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); scene.remove(o); });
    return;
  }

  // Serialise builds — queue the latest requested centre instead of racing.
  if (_terrainBuilding) { _terrainPending = [centerX, centerZ]; return; }
  _terrainBuilding = true;
  try {

  const ZOOM = 10;
  const STEP_M = isTopo ? 140 : 180;
  const RANGE_M = isTopo ? 20000 : 18000;
  const VERT_EXAG = 1.3;
  const EXAG_FLOOR = 200;
  const SNOW_LINE = 700;
  const TREE_LINE = 550;

  // Capture existing meshes; swap them out only once the new mesh is ready so
  // terrain never blinks out while tiles stream in.
  const oldMeshes = scene.children.filter(o => o.name === 'terrainMesh');

  const [cLat, cLng] = worldToLatLng(centerX, centerZ);
  const dLat = RANGE_M / 111320;
  const dLng = RANGE_M / (111320 * Math.cos(cLat * Math.PI / 180));
  const [tx0, ty0] = latLngToTileXY(cLat + dLat, cLng - dLng, ZOOM);
  const [tx1, ty1] = latLngToTileXY(cLat - dLat, cLng + dLng, ZOOM);

  const fetches = [];
  for (let tx = tx0; tx <= tx1; tx++)
    for (let ty = ty0; ty <= ty1; ty++)
      fetches.push(fetchTerrainTile(ZOOM, tx, ty));
  await Promise.all(fetches);

  const gridW = Math.ceil(RANGE_M * 2 / STEP_M) + 1;
  const gridH = gridW;
  const noise = (x, z, s) => Math.abs(Math.sin(x * s * 0.137 + z * s * 0.311) * 43758.5453) % 1;
  const positions = new Float32Array(gridW * gridH * 3);
  const colors = new Float32Array(gridW * gridH * 3);
  const elevArray = new Float32Array(gridW * gridH);
  const maxDist = RANGE_M / M_PER_UNIT;

  const skyR = 0.10, skyG = 0.29, skyB = 0.40;

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const wx = centerX + (gx / (gridW - 1) * 2 - 1) * RANGE_M / M_PER_UNIT;
      const wz = centerZ + (gy / (gridH - 1) * 2 - 1) * RANGE_M / M_PER_UNIT;
      const [lat, lng] = worldToLatLng(wx, wz);
      const elev = sampleElevation(lat, lng, ZOOM);
      const idx = gy * gridW + gx;
      const p = idx * 3;

      let renderElev;
      if (elev <= 0) {
        renderElev = -2;
      } else if (elev > EXAG_FLOOR) {
        const base = EXAG_FLOOR / M_PER_UNIT;
        const extra = (elev - EXAG_FLOOR) / M_PER_UNIT;
        renderElev = base + extra * VERT_EXAG;
      } else {
        renderElev = elev / M_PER_UNIT;
      }

      positions[p] = wx;
      positions[p + 1] = renderElev;
      positions[p + 2] = wz;
      elevArray[idx] = elev;

      let r, g, b;
      if (isNatural) {
        if (elev <= 0)            { r=0.03; g=0.06; b=0.10; }
        else if (elev < 3)        { r=0.45; g=0.42; b=0.30; }
        else if (elev < 30)       { r=0.12; g=0.28; b=0.10; }
        else if (elev < 80)       { r=0.10; g=0.24; b=0.08; }
        else if (elev < 180)      { r=0.08; g=0.20; b=0.07; }
        else if (elev < 320)      { r=0.10; g=0.18; b=0.07; }
        else if (elev < 480)      { r=0.14; g=0.18; b=0.09; }
        else if (elev < TREE_LINE){ r=0.20; g=0.20; b=0.14; }
        else if (elev < SNOW_LINE){ r=0.36; g=0.34; b=0.28; }
        else                      { r=0.82; g=0.84; b=0.88; }
      } else {
        if (elev <= 0)            { r=0.05; g=0.10; b=0.16; }
        else if (elev < 3)        { r=0.72; g=0.68; b=0.48; }
        else if (elev < 30)       { r=0.24; g=0.48; b=0.20; }
        else if (elev < 80)       { r=0.20; g=0.42; b=0.16; }
        else if (elev < 180)      { r=0.16; g=0.36; b=0.13; }
        else if (elev < 320)      { r=0.18; g=0.28; b=0.12; }
        else if (elev < 480)      { r=0.30; g=0.30; b=0.22; }
        else if (elev < TREE_LINE){ r=0.38; g=0.34; b=0.26; }
        else if (elev < SNOW_LINE){ r=0.48; g=0.46; b=0.40; }
        else                      { r=0.88; g=0.90; b=0.94; }
      }

      const n = noise(wx, wz, 1);
      r = Math.max(0, r + (n - 0.5) * 0.03);
      g = Math.max(0, g + (n - 0.5) * 0.04);
      b = Math.max(0, b + (n - 0.5) * 0.02);

      if (elev >= SNOW_LINE) {
        const snowN = noise(wx, wz, 11);
        const patchiness = 0.7 + snowN * 0.3;
        r = r * patchiness + (1 - patchiness) * 0.6;
        g = g * patchiness + (1 - patchiness) * 0.58;
        b = b * patchiness + (1 - patchiness) * 0.55;
      }

      const dist = Math.hypot(wx - centerX, wz - centerZ);
      const atmosBlend = Math.min(1, Math.pow(dist / maxDist, 2.2) * 0.65);
      if (elev > 0 && atmosBlend > 0.01) {
        r = r * (1 - atmosBlend) + skyR * atmosBlend;
        g = g * (1 - atmosBlend) + skyG * atmosBlend;
        b = b * (1 - atmosBlend) + skyB * atmosBlend;
      }

      colors[p]     = r;
      colors[p + 1] = g;
      colors[p + 2] = b;
    }
  }

  const indices = [];
  for (let gy = 0; gy < gridH - 1; gy++) {
    for (let gx = 0; gx < gridW - 1; gx++) {
      const v0 = gy * gridW + gx, v1 = v0 + 1;
      const v2 = (gy + 1) * gridW + gx, v3 = v2 + 1;
      if (elevArray[v0] > 0 || elevArray[v1] > 0 || elevArray[v2] > 0 || elevArray[v3] > 0) {
        indices.push(v0, v2, v1, v1, v2, v3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrainMesh';
  scene.add(mesh);

  // Scatter instanced trees on land between 5m and tree line
  const treeGeo = new THREE.ConeGeometry(0.7, 3.5, 5);
  const treeMat = new THREE.MeshLambertMaterial({ color: isNatural ? 0x142e12 : 0x1e4418 });
  const maxTrees = 6000;
  const treeMesh = new THREE.InstancedMesh(treeGeo, treeMat, maxTrees);
  treeMesh.name = 'terrainMesh';
  const dummy = new THREE.Object3D();
  let ti = 0;
  const nearLimit = 2000 / M_PER_UNIT;
  for (let gy = 0; gy < gridH && ti < maxTrees; gy += 2) {
    for (let gx = 0; gx < gridW && ti < maxTrees; gx += 2) {
      const idx = gy * gridW + gx;
      const e = elevArray[idx];
      if (e < 5 || e > TREE_LINE) continue;
      const wx = positions[idx*3], wz = positions[idx*3+2];
      const dist = Math.hypot(wx - centerX, wz - centerZ);
      if (dist > nearLimit && Math.random() > 0.3) continue;
      const n = noise(wx, wz, 7);
      if (n < 0.30) continue;
      const wy = positions[idx*3+1];
      const sc = 0.7 + n * 1.2;
      dummy.position.set(wx + (n-0.5)*6, wy + sc*1.75, wz + (noise(wx,wz,13)-0.5)*6);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      treeMesh.setMatrixAt(ti++, dummy.matrix);
    }
  }
  treeMesh.count = ti;
  treeMesh.instanceMatrix.needsUpdate = true;
  scene.add(treeMesh);

  // New mesh is in the scene — now drop the previous one (seamless swap).
  oldMeshes.forEach(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); scene.remove(o); });

  terrainGrid = {
    grid: elevArray, GRID: gridW,
    wR: RANGE_M / M_PER_UNIT, step: STEP_M / M_PER_UNIT,
    originX: centerX, originZ: centerZ
  };
  _terrainCenter = { x: centerX, z: centerZ };
  _terrainRebuildThresh = (RANGE_M / M_PER_UNIT) * 0.5;

  scene.fog = fogEnabled ? new THREE.FogExp2(0x1a4a65, isNatural ? 0.0004 : 0.0006) : null;

  } finally {
    _terrainBuilding = false;
    if (_terrainPending) {
      const [px, pz] = _terrainPending;
      _terrainPending = null;
      buildTerrain(px, pz);
    }
  }
}

// Called periodically from the main loop. When the boat has explored past
// half the mesh radius, rebuild the terrain centred on the boat — this also
// pulls + caches any new elevation tiles onto the Optiplex.
function maybeRebuildTerrain() {
  if (_terrainBuilding || !_terrainCenter) return;
  if (landMode !== 'topo' && landMode !== 'natural') return;
  if (typeof bx !== 'number' || typeof bz !== 'number') return;
  const d = Math.hypot(bx - _terrainCenter.x, bz - _terrainCenter.z);
  if (d > _terrainRebuildThresh) buildTerrain(bx, bz);
}

// ─── Rocks — built dynamically from OSM or generated near shore ──────────
// Call buildRockMeshes(rocks) after ROCKS is populated.
function buildRockMeshes(rocks) {
  scene.children.filter(o => o.name === 'rock').forEach(r => { r.geometry.dispose(); scene.remove(r); });
  rocks.forEach(({ x, z, r }) => {
    const geo = new THREE.DodecahedronGeometry(r * 0.7, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x5a4a3a });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'rock';
    mesh.position.set(x, 0.3, z);
    mesh.rotation.set(Math.random(), Math.random(), Math.random());
    scene.add(mesh);
  });
}

