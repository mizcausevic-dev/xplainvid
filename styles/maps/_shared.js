// Shared helpers for the 'maps' collection: gazetteer, projections, number formatting, payload parsing.
import { LAND, isLand } from './_geo.js';

export { LAND, isLand };

const D2R = Math.PI / 180;

/** Small public gazetteer (city name -> [lon, lat]); plain geographic names only. */
export const CITIES = {
  'new york': [-74.0, 40.7], 'los angeles': [-118.2, 34.05], 'chicago': [-87.6, 41.9], 'miami': [-80.2, 25.8],
  'vancouver': [-123.1, 49.3], 'toronto': [-79.4, 43.7], 'mexico city': [-99.1, 19.4], 'panama city': [-79.5, 9.0],
  'bogota': [-74.1, 4.7], 'lima': [-77.0, -12.05], 'sao paulo': [-46.6, -23.55], 'santos': [-46.3, -23.95],
  'buenos aires': [-58.4, -34.6], 'anchorage': [-149.9, 61.2], 'honolulu': [-157.9, 21.3], 'reykjavik': [-21.9, 64.1],
  'london': [-0.1, 51.5], 'paris': [2.35, 48.85], 'rotterdam': [4.5, 51.9], 'hamburg': [10.0, 53.55], 'madrid': [-3.7, 40.4],
  'berlin': [13.4, 52.5], 'rome': [12.5, 41.9], 'istanbul': [29.0, 41.0], 'moscow': [37.6, 55.75], 'casablanca': [-7.6, 33.6],
  'cairo': [31.25, 30.05], 'lagos': [3.4, 6.45], 'nairobi': [36.8, -1.3], 'cape town': [18.4, -33.9], 'johannesburg': [28.0, -26.2],
  'dubai': [55.3, 25.2], 'mumbai': [72.9, 19.1], 'delhi': [77.2, 28.6], 'singapore': [103.8, 1.35], 'jakarta': [106.8, -6.2],
  'bangkok': [100.5, 13.75], 'hong kong': [114.2, 22.3], 'shanghai': [121.5, 31.2], 'beijing': [116.4, 39.9],
  'seoul': [127.0, 37.55], 'tokyo': [139.7, 35.7], 'manila': [121.0, 14.6], 'sydney': [151.2, -33.85], 'perth': [115.9, -31.95],
  'auckland': [174.8, -36.85],
};
/** Display names for the gazetteer keys. */
const PRETTY = { 'sao paulo': 'São Paulo', 'bogota': 'Bogotá' };
export const cityLabel = (key) => PRETTY[key] || key.replace(/\b\w/g, (c) => c.toUpperCase());
export const CITY_OPTIONS = Object.keys(CITIES).map((k) => ({ value: k, label: cityLabel(k) }));

/** Look up a free-text city name; unknown names get a stable fallback location (flagged as such). */
export function locate(name, hashString) {
  const key = String(name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  if (CITIES[key]) return { lonlat: CITIES[key], known: true };
  const keys = Object.keys(CITIES), h = hashString(key || 'x');
  const base = CITIES[keys[h % keys.length]];
  // nudge off the real city so two unknown names never stack exactly
  return { lonlat: [base[0] + ((h >>> 8) % 70) / 10 - 3.5, base[1] + ((h >>> 16) % 50) / 10 - 2.5], known: false };
}

/** lon/lat (deg) -> unit vector, y up, matching a three.js SphereGeometry's default UV orientation. */
export function lonLatToVec3(lon, lat, r = 1) {
  const phi = (90 - lat) * D2R, theta = (lon + 180) * D2R;
  return [-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
}

/**
 * Equirectangular projection with a standard parallel, fitted so that a lon/lat bbox lands inside a target rect.
 * Returns { fwd([lon,lat]) -> [x,y], inv(x,y) -> [lon,lat], scale }.
 */
export function fitProjection(bbox, rect, lat0 = null) {
  const [lo0, la0, lo1, la1] = bbox;
  const k = Math.cos((lat0 ?? (la0 + la1) / 2) * D2R);
  const bw = (lo1 - lo0) * k, bh = la1 - la0;
  const s = Math.min(rect.w / Math.max(1e-6, bw), rect.h / Math.max(1e-6, bh));
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2, mlon = (lo0 + lo1) / 2, mlat = (la0 + la1) / 2;
  return {
    scale: s, k,
    fwd: ([lon, lat]) => [cx + (lon - mlon) * k * s, cy - (lat - mlat) * s],
    inv: (x, y) => [mlon + (x - cx) / (k * s), mlat - (y - cy) / s],
  };
}

/** Trace all land rings into the current path using a projection fwd(). Skips antimeridian jumps. */
export function landPath(g, fwd, minLat = -62) {
  g.beginPath();
  for (const ring of LAND) {
    let first = true, prev = null;
    for (const ll of ring) {
      if (ll[1] < minLat) { first = true; continue; }
      const [x, y] = fwd(ll);
      if (first || (prev && Math.abs(ll[0] - prev[0]) > 180)) { g.moveTo(x, y); first = false; } else g.lineTo(x, y);
      prev = ll;
    }
    g.closePath();
  }
}

/** Interpolate along the great circle between two lon/lat points (t in 0..1). */
export function greatCircle(a, b, t) {
  const v1 = lonLatToVec3(a[0], a[1]), v2 = lonLatToVec3(b[0], b[1]);
  const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
  const om = Math.acos(dot);
  if (om < 1e-6) return a.slice();
  const s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om);
  const x = v1[0] * s1 + v2[0] * s2, y = v1[1] * s1 + v2[1] * s2, z = v1[2] * s1 + v2[2] * s2;
  const lat = 90 - Math.acos(Math.max(-1, Math.min(1, y))) / D2R;
  let lon = Math.atan2(z, -x) / D2R - 180; if (lon < -180) lon += 360;
  return [lon, lat];
}
/** Great-circle distance in km. */
export function distanceKm(a, b) {
  const v1 = lonLatToVec3(a[0], a[1]), v2 = lonLatToVec3(b[0], b[1]);
  return Math.acos(Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]))) * 6371;
}

/** Compact number formatting: 1234 -> 1.2K, 12_500_000 -> 12.5M. */
export function compact(v, decimals = 1) {
  const a = Math.abs(v);
  const [d, s] = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e4 ? [1e3, 'K'] : [1, ''];
  if (d === 1) return Math.round(v).toLocaleString('en-US');
  const n = v / d;
  if (Math.abs(n) >= 999.5 && d < 1e12) return compact(Math.sign(v) * d * 1000, decimals);
  return (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(decimals)).replace(/\.0+$/, '') + s;
}
export const withCommas = (v, decimals = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Parse "12, 18.5, 40" -> [12, 18.5, 40]; garbage -> NaN entries removed later by caller. */
export const parseNums = (s) => String(s ?? '').split(/[,;\s|]+/).filter(Boolean).map((x) => Number(x.replace(/[^0-9.eE+\-]/g, '')));

/** Animate the first number inside a string: countString('21,000 km', 0.5) -> '10,500 km'. Keeps format. */
export function countString(str, p) {
  const s = String(str ?? '');
  const m = s.match(/-?\d[\d,]*(\.\d+)?/);
  if (!m) return s;
  const raw = m[0], decimals = m[1] ? m[1].length - 1 : 0, commas = raw.includes(',');
  const v = Number(raw.replace(/,/g, '')) * Math.max(0, Math.min(1, p));
  const out = commas ? v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : v.toFixed(decimals);
  return s.slice(0, m.index) + out + s.slice(m.index + raw.length);
}

/** Rasterize the land outline into an equirectangular alpha mask: lookup(lon, lat) -> 0..1. Cached per size. */
const maskCache = new Map();
export function landMask(lib, w = 2048) {
  if (maskCache.has(w)) return maskCache.get(w);
  const h = w / 2, c = lib.makeCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  const fwd = ([lon, lat]) => [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
  g.fillStyle = '#fff'; landPath(g, fwd, -90); g.fill('evenodd');
  const data = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
  const lookup = (lon, lat) => {
    lon = ((((lon + 180) % 360) + 360) % 360);
    const x = Math.min(w - 1, Math.max(0, Math.floor((lon / 360) * w))), y = Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h)));
    return a[y * w + x] / 255;
  };
  const res = { lookup, canvas: c, w, h };
  maskCache.set(w, res);
  return res;
}

/**
 * fitParagraph + line balancing: keeps the same size and line count but narrows the measure so the
 * last line is not a lonely orphan. Returns { size, lines, lineHeight, width }.
 */
export function balancedParagraph(lib, g, str, maxW, maxH, max, min, weight, family, lh = 1.15, maxLines = 99) {
  let fit = lib.fitParagraph(g, str, maxW, maxH, max, min, weight, family, lh, maxLines);
  if (fit.lines.length < 2) return { ...fit, width: maxW };
  // Orphan guard: when the last line is one lonely word, accept a slightly smaller size (down to ~86%)
  // if it saves that line. Balancing alone cannot fix it because it keeps the line count.
  const last = fit.lines[fit.lines.length - 1];
  if (!/\s/.test(last.trim()) && !last.endsWith('\u2026')) {
    const words = String(str ?? '').split(/\s+/).filter(Boolean);
    g.save(); if ('letterSpacing' in g) g.letterSpacing = '0px';
    for (let s = fit.size - 1; s >= Math.max(min, Math.round(fit.size * 0.86)); s--) {
      g.font = lib.font(weight, s, family);
      if (words.some((w) => g.measureText(w).width > maxW)) continue;
      const ls = lib.wrapLines(g, str, maxW);
      if (ls.length < fit.lines.length && ls.length * s * lh <= maxH) { fit = { size: s, lines: ls, lineHeight: s * lh }; break; }
    }
    g.restore();
    if (fit.lines.length < 2) return { ...fit, width: maxW };
  }
  g.save(); g.font = lib.font(weight, fit.size, family);
  let lo = maxW * 0.5, hi = maxW, best = fit.lines;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2, ls = lib.wrapLines(g, str, mid);
    if (ls.length <= fit.lines.length) { hi = mid; best = ls; } else lo = mid;
  }
  g.restore();
  return { ...fit, lines: best, width: hi };
}
