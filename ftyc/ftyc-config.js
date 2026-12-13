// ─── Locations — three hardcoded sailing spots ────────────────────────────
// lat/lng are verified OSM bay centroids (open water) — world origin (0,0) = open water
const LOCATIONS = [
  { name:'Maple Bay',       desc:'Vancouver Island',   lat:48.8120, lng:-123.5985, radiusM:1500, spawn:{x:0, z:0, hdg:180} },
  { name:'Fulford Harbour', desc:'Salt Spring Island', lat:48.7534, lng:-123.4148, radiusM:1200, spawn:{x:0, z:0, hdg:200} },
  { name:'Burgoyne Bay',    desc:'Salt Spring Island', lat:48.7971, lng:-123.5400, radiusM:1000, spawn:{x:0, z:0, hdg:190} },
];
let LOCATION = LOCATIONS[0];


// ─── Basemap tiles ──────────────────────────────────────────────────────────
// CARTO began stamping "API KEY REQUIRED" diagonally across their free
// anonymous raster tiles (seen 2026-08-26), so every Leaflet view here draws
// from Esri's keyless ArcGIS Online basemap instead. Picked over plain OSM for
// two reasons: it sends Cache-Control: max-age=86400 where OSM's standard
// tiles send no-cache (the minimap repaints constantly, so revalidating every
// tile costs us), and its pastel palette keeps the red coastline chains and
// the boat markers legible the way voyager did.
//   Keyless fallback if Esri ever goes the same way as CARTO:
//   https://tile.openstreetmap.org/{z}/{x}/{y}.png
// Both layers live here so the next provider change is one edit, not four.
const BASEMAP_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const BASEMAP_ATTR = 'Tiles &copy; Esri';
const SEAMARK_URL = 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png';
const SEAMARK_ATTR = '\u00a9 <a href="https://www.openseamap.org/">OpenSeaMap</a>';

// opts: any Leaflet tileLayer option (e.g. { opacity: 0.85 }).
function addBaseMap(map, opts) {
  return L.tileLayer(BASEMAP_URL, Object.assign({
    attribution: BASEMAP_ATTR,
    maxZoom: 19,
    crossOrigin: true
  }, opts || {})).addTo(map);
}

function addSeamarks(map, opacity) {
  return L.tileLayer(SEAMARK_URL, {
    attribution: SEAMARK_ATTR,
    // OpenSeaMap has no seamark tiles past z18; without this Leaflet requests
    // 404s at deeper zoom instead of upscaling the z18 tile it already has.
    maxZoom: 18,
    maxNativeZoom: 18,
    opacity: (opacity == null ? 0.85 : opacity),
    crossOrigin: true
  }).addTo(map);
}
