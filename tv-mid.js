// FTYC TV: runs after the game modules, before tv.js. Elevation tiles: this site's mirror first,
// then the box (only if reachable), then AWS direct.
'use strict';
fetchTerrainTile = async function (z, x, y) {
  const key = `${z}_${x}_${y}`;
  if (_terrainTileCache[key]) return _terrainTileCache[key];
  let tile = await _loadTerrainImg(`elev/${z}_${x}_${y}.png`, key);
  if (!tile && window.TV_BOX) tile = await _loadTerrainImg(`https://driftwest.xyz/api/analytics/elev/${z}/${x}/${y}.png`, key);
  if (!tile) tile = await _loadTerrainImg(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, key);
  if (!tile) _terrainTileCache[key] = { empty: true };
  return _terrainTileCache[key];
};
