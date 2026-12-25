import L from 'leaflet'

/**
 * The background map (streets and place names) under every Leaflet map.
 *
 * CARTO's light "Positron" tiles need a free key since September 2026; without
 * one CARTO sends tiles stamped "API KEY REQUIRED". Set VITE_CARTO_BASEMAPS_KEY
 * in the hosting settings and rebuild. With no key, the maps fall back to
 * OpenStreetMap's own tiles, which need no key. Those are busy, so a style in
 * index.css drains their color.
 */
const CARTO_KEY = (import.meta.env.VITE_CARTO_BASEMAPS_KEY as string | undefined)?.trim()

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

export function addBasemap(map: L.Map): L.TileLayer {
  const layer = CARTO_KEY
    ? L.tileLayer(`https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_KEY)}`, {
        attribution: `${OSM_ATTRIBUTION} &copy; <a href="https://carto.com/attributions">CARTO</a>`,
        subdomains: 'abcd',
        maxZoom: 19,
      })
    : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: OSM_ATTRIBUTION,
        maxZoom: 19,
        className: 'quiet-tiles', // index.css
      })
  return layer.addTo(map)
}
