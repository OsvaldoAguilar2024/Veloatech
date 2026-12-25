/** Rutas planeadas: lectura del GPX, altimetría, subidas y posición del ciclista. Cálculos puros, sin pantalla. */
import { haversine } from "./engine";
export type Climb = { a: number; b: number; gain: number }; // metros desde el inicio de la ruta
/** Puntos a distancia pareja (step metros): el punto i está a i*step del inicio. */
export type Path = { id: string; uid: number; name: string; step: number; lat: number[]; lon: number[]; e: number[] | null; total: number; up: number; climbs: Climb[]; tm?: number[] }; // tm: segundos en movimiento en cada punto, si viene de una salida
export type Follow = { d: number; off: boolean; back: number }; // back: metros que lleva en sentido contrario
type Raw = { lat: number; lon: number; ele: number | null; s?: number };

const P = (r: Raw) => ({ ...r, t: 0 });
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function parseGpx(text: string): { name: string; pts: Raw[] } {
  const x = new DOMParser().parseFromString(text, "application/xml"), all = (n: string) => [...x.getElementsByTagNameNS("*", n)];
  if (x.getElementsByTagName("parsererror").length || !all("gpx").length) throw new Error("Ese archivo no es una ruta GPX");
  const found = all("trkpt"), src = found.length ? found : all("rtept");
  const pts = src.map(p => { const e = parseFloat([...p.children].find(c => c.localName === "ele")?.textContent ?? ""); return { lat: Number(p.getAttribute("lat") ?? NaN), lon: Number(p.getAttribute("lon") ?? NaN), ele: Number.isFinite(e) ? e : null }; })
    .filter(p => Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  const name = [...all("trk"), ...all("rte"), ...all("metadata")].map(t => [...t.children].find(c => c.localName === "name")?.textContent?.trim()).find(Boolean);
  return { name: (name ?? "").slice(0, 60), pts };
}

/** smooth: metros a cada lado que se promedian. La altitud del GPS del celular necesita más que la de un archivo. */
export function buildPath(id: string, uid: number, name: string, pts: Raw[], smooth = 60): Path {
  const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + haversine(P(pts[i - 1]), P(pts[i])));
  const total = d[d.length - 1] ?? 0;
  if (pts.length < 2 || total < 200) throw new Error("La ruta es muy corta o no trae recorrido");
  if (total > 1e6) throw new Error("La ruta pasa de 1.000 km");
  const known = pts.map((p, i) => [d[i], p.ele] as const).filter((p): p is readonly [number, number] => p[1] != null), hasEle = known.length > pts.length * .8;
  const step = Math.max(20, total / 5000), n = Math.floor(total / step) + 1, lat: number[] = [], lon: number[] = [], raw: number[] = [], timed = pts.every(p => p.s != null), tm: number[] = [];
  for (let i = 0, j = 0, k = 0; i < n; i++) {
    const x = i * step; while (j < d.length - 2 && d[j + 1] < x) j++;
    const f = d[j + 1] > d[j] ? clamp((x - d[j]) / (d[j + 1] - d[j]), 0, 1) : 0;
    lat.push(pts[j].lat + (pts[j + 1].lat - pts[j].lat) * f); lon.push(pts[j].lon + (pts[j + 1].lon - pts[j].lon) * f);
    if (timed) tm.push(pts[j].s! + (pts[j + 1].s! - pts[j].s!) * f);
    if (hasEle) { while (k < known.length - 2 && known[k + 1][0] < x) k++; const [a, b] = [known[k], known[k + 1]]; raw.push(a[1] + (b[1] - a[1]) * (b[0] > a[0] ? clamp((x - a[0]) / (b[0] - a[0]), 0, 1) : 0)); }
  }
  let e: number[] | null = null, up = 0;
  if (hasEle) {
    const w = Math.max(1, Math.round(smooth / step)), sum = [0]; raw.forEach(v => sum.push(sum[sum.length - 1] + v));
    e = raw.map((_, i) => { const r = Math.min(w, i, n - 1 - i); return (sum[i + r + 1] - sum[i - r]) / (2 * r + 1); });
    let ref = e[0]; for (const v of e) if (Math.abs(v - ref) > 3) { if (v > ref) up += v - ref; ref = v; }
  }
  return { id, uid, name: name || "Mi ruta", step, lat, lon, e, total, up, climbs: e ? findClimbs(e, step) : [], ...(timed ? { tm } : {}) };
}

/** Una subida: mínimo 500 m de largo, 3 % en promedio y 25 m de desnivel. Aguanta descansos y bajadas cortas. */
export function findClimbs(e: number[], step: number): Climb[] {
  const out: Climb[] = [], k = (m: number) => Math.max(1, Math.round(m / step)), S = k(200), F = k(1000);
  const close = (a: number, b: number) => {
    while (b - a > S && e[a + S] - e[a] < .025 * S * step) a++;      // quita lo plano del comienzo
    while (b - a > S && e[b] - e[b - S] < .02 * S * step) b--;       // y del final
    const len = (b - a) * step, gain = e[b] - e[a];
    if (len >= 500 && gain >= 25 && gain / len >= .03) out.push({ a: a * step, b: b * step, gain });
  };
  let a = 0, top = 0;
  for (let i = 1; i < e.length; i++) {
    if (e[i] > e[top]) top = i;
    const gain = e[top] - e[a], drop = e[top] - e[i], flat = i - a > F && gain > 15 && e[i] - e[i - F] < 12;
    if (gain < 10 && e[i] <= e[a]) { a = top = i; continue; }
    if (drop > Math.max(12, gain * .12) || flat) { close(a, top); a = top = i; }
  }
  close(a, top);
  return out;
}

export const eleAt = (p: Path, d: number) => { if (!p.e) return null; const x = clamp(d / p.step, 0, p.e.length - 1), i = Math.min(Math.floor(x), p.e.length - 2); return p.e[i] + (p.e[i + 1] - p.e[i]) * (x - i); };
/** Pendiente (%) del tramo de 60 m que viene. */
export const gradeAt = (p: Path, d: number) => { const a = clamp(d - 20, 0, p.total - 80), b = a + 80; return p.e ? 100 * (eleAt(p, b)! - eleAt(p, a)!) / 80 : null; };

const NEAR = 50;
export function follow(p: Path, pos: { lat: number; lon: number }, prev: Follow | null): Follow {
  const k = Math.cos(pos.lat * Math.PI / 180) * 111320, dist = (i: number) => Math.hypot((p.lat[i] - pos.lat) * 111320, (p.lon[i] - pos.lon) * k), n = p.lat.length;
  const make = (i: number): Follow => { const d = Math.min(i * p.step, p.total); return { d, off: false, back: prev ? clamp(prev.back + (prev.d - d), 0, 400) : 0 }; };
  if (prev) { // Cerca de donde iba. En rutas de ida y vuelta por la misma vía gana el avance más corto.
    const i0 = Math.round(prev.d / p.step), lo = Math.max(0, i0 - Math.ceil(200 / p.step)), hi = Math.min(n - 1, i0 + Math.ceil(600 / p.step));
    let best = -1, cost = Infinity;
    for (let i = lo; i <= hi; i++) { const x = dist(i); if (x > NEAR) continue; const c = x + Math.abs(i - i0) * p.step * (i < i0 ? .16 : .08); if (c < cost) { cost = c; best = i; } }
    if (best >= 0) return make(best);
  }
  // Primera vez, o volvió después de un desvío: el primer paso cercano que esté por delante.
  const from = prev ? Math.max(0, Math.round(prev.d / p.step)) : 0;
  for (const [lo, hi] of [[from, n], [0, from]]) {
    let best = -1, bx = NEAR;
    for (let i = lo; i < hi; i++) { const x = dist(i); if (x < bx) { bx = x; best = i; } else if (best >= 0 && x > NEAR) break; }
    if (best >= 0) return { ...make(best), back: 0 };
  }
  return { d: prev?.d ?? 0, off: true, back: 0 };
}
export const reversed = (f: Follow | null) => !!f && f.back > 250;
export const climbAt = (p: Path, f: Follow | null) => (!f || f.off || reversed(f) ? -1 : p.climbs.findIndex(c => f.d >= c.a - 60 && f.d < c.b - 10));

/** Tramos parejos de la subida, con su pendiente. */
export function slices(p: Path, c: Climb): { a: number; b: number; g: number }[] {
  const len = c.b - c.a, s = [100, 200, 250, 500, 1000, 2000, 5000].find(x => len / x <= 12) ?? len / 12, out = [];
  for (let a = c.a; a < c.b - s * .25; a += s) { const b = c.b - a - s < s * .25 ? c.b : Math.min(a + s, c.b); out.push({ a, b, g: 100 * (eleAt(p, b)! - eleAt(p, a)!) / (b - a) }); if (b === c.b) break; }
  return out;
}
export const slopeColor = (g: number) => (g < 3 ? "#7fae86" : g < 5 ? "#3f9e4d" : g < 8 ? "#e0b100" : g < 11 ? "#e8730c" : "#c62828");
