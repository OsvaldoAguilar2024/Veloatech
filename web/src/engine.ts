/** Cálculos puros de la salida. No tocan pantalla, red ni sensores: se prueban con vitest. */
export type Pos = { lat: number; lon: number; ele: number | null; t: number };
export type Reading = { speed: number | null; power: number | null; cad: number | null; hr: number | null; pos: Pos | null };
/** [hora ms, lat, lon, altitud, W, rpm, ppm, m/s] */
export type Point = [number, number | null, number | null, number | null, number | null, number | null, number | null, number | null];
export type Avg = { n: number; sum: number };
export type Live = {
  id: string; uid: number; start: number; recording: boolean; lastT: number | null;
  moving: number; gap: number; dist: number; asc: number; kj: number; maxS: number; maxP: number;
  p: Avg; c: Avg; h: Avg; np: { win: number[]; sum4: number; n: number }; zones: number[];
  laps: { s: number; m: number }[]; lapT: number; lapD: number; eleRef: number | null;
  maxH: number; lapP: Avg; slope: { d: number; e: number }[];
  fix: { pos: Pos; dist: number; moving: number } | null;
  last?: Pos | null; // dónde quedó antes de una pausa o de un cierre largo
  prof?: { d: number; e: number }[]; profGap?: number; eleS?: number; ghost?: { id: string; base: number }; // altimetría recorrida, hasta 240 puntos
};
export const ZONES: [string, number][] = [["Z1 suave", 0], ["Z2 fondo", .55], ["Z3 tempo", .75], ["Z4 umbral", .9], ["Z5 VO2", 1.05], ["Z6 máximo", 1.2]];
export const zoneOf = (w: number, ftp: number) => ZONES.reduce((z, x, i) => (w >= x[1] * ftp ? i : z), 0);
const avg = (): Avg => ({ n: 0, sum: 0 });
const add = (a: Avg, v: number) => { a.n++; a.sum += v; };
export const mean = (a: Avg) => (a.n ? a.sum / a.n : null);

export const newLive = (id: string, uid: number, now: number): Live => ({
  id, uid, start: now, recording: true, lastT: null, moving: 0, gap: 0, dist: 0, asc: 0, kj: 0, maxS: 0, maxP: 0,
  p: avg(), c: avg(), h: avg(), np: { win: [], sum4: 0, n: 0 }, zones: [0, 0, 0, 0, 0, 0], laps: [], lapT: 0, lapD: 0, eleRef: null, maxH: 0, lapP: avg(), slope: [], fix: null,
});

export function haversine(a: Pos, b: Pos) {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
export const normalized = (L: Live) => (L.np.n ? (L.np.sum4 / L.np.n) ** .25 : null);

/** Pendiente aproximada (%) de los últimos 100 m, por regresión para suavizar la altitud del GPS. */
export function grade(L: Live) {
  const s = L.slope;
  if (s.length < 4 || s[s.length - 1].d - s[0].d < 50) return null;
  const mx = s.reduce((a, p) => a + p.d, 0) / s.length, my = s.reduce((a, p) => a + p.e, 0) / s.length;
  let a = 0, b = 0;
  for (const p of s) { a += (p.d - mx) * (p.e - my); b += (p.d - mx) ** 2; }
  return Math.max(-35, Math.min(35, 100 * a / b));
}

const MOVING = .8, MAX_SPEED = 30, LONG_STOP = 1800;

/** Avanza la salida un paso (cerca de 1 s) y devuelve el punto que se debe guardar. */
export function step(L: Live, r: Reading, now: number, ftp: number): Point | null {
  const raw = L.lastT == null ? 0 : (now - L.lastT) / 1000;
  L.lastT = now;
  if (raw > LONG_STOP) { L.last = L.fix?.pos ?? L.last ?? null; L.fix = null; return null; } // Más de 30 min cerrada: se trata como pausa.
  const dt = Math.min(Math.max(raw, 0), 3);
  const lost = raw - dt + (r.speed == null && r.power == null && L.fix ? dt : 0);
  L.gap += lost;

  if ((r.speed ?? 0) > MOVING || (r.power ?? 0) > 0) {
    L.moving += dt; L.dist += (r.speed ?? 0) * dt; L.maxS = Math.max(L.maxS, r.speed ?? 0);
    if (r.power != null) {
      add(L.p, r.power); add(L.lapP, r.power); L.kj += r.power * dt / 1000; L.maxP = Math.max(L.maxP, r.power); L.zones[zoneOf(r.power, ftp)] += dt;
      const w = L.np.win; w.push(r.power); if (w.length > 30) w.shift();
      if (w.length === 30) { L.np.sum4 += (w.reduce((a, b) => a + b, 0) / 30) ** 4; L.np.n++; }
    }
    if (r.cad) add(L.c, r.cad);
    if (r.hr) { add(L.h, r.hr); L.maxH = Math.max(L.maxH, r.hr); }
  }
  if (r.pos && r.pos.t !== L.fix?.pos.t) {
    const f = L.fix, secs = f ? (r.pos.t - f.pos.t) / 1000 : 0;
    if (f && secs > 6) { // Se perdió la señal o se bloqueó la pantalla: recupera el tramo en línea recta.
      const d = haversine(f.pos, r.pos), v = d / secs;
      if (v > MOVING && v < MAX_SPEED) { L.dist = Math.max(L.dist, f.dist + d); L.moving = Math.max(L.moving, f.moving + secs); }
    }
    L.fix = { pos: r.pos, dist: L.dist, moving: L.moving };
    const e = r.pos.ele;
    if (e != null) {
      const s = L.slope;
      if (!s.length || L.dist - s[s.length - 1].d >= 5) { s.push({ d: L.dist, e }); while (s.length > 2 && L.dist - s[1].d >= 100) s.shift(); }
      L.eleS = L.eleS == null ? e : L.eleS + (e - L.eleS) / 8;
      const q = (L.prof ??= []), gap = (L.profGap ??= 20);
      if (!q.length || L.dist - q[q.length - 1].d >= gap) { q.push({ d: L.dist, e: L.eleS }); if (q.length > 240) { L.prof = q.filter((_, i) => i % 2 === 0); L.profGap = gap * 2; } }
      if (L.eleRef == null) L.eleRef = e;
      else if (Math.abs(e - L.eleRef) > 4) { if (e > L.eleRef) L.asc += e - L.eleRef; L.eleRef = e; }
    }
  }
  if (!r.pos && r.power == null && r.speed == null) return null;
  const n = (v: number | null | undefined, k = 1) => (v == null ? null : Math.round(v * k) / k);
  return [now, n(r.pos?.lat, 1e6), n(r.pos?.lon, 1e6), n(r.pos?.ele, 10), n(r.power), n(r.cad), n(r.hr), n(r.speed, 100)];
}

export function lap(L: Live) {
  const x = { s: Math.round(L.moving - L.lapT), m: Math.round(L.dist - L.lapD) };
  L.laps.push(x); L.lapP = avg(); L.lapT = L.moving; L.lapD = L.dist;
  return x;
}

export type Ride = {
  client_id: string; name: string; started_at: number; moving_s: number; gap_s: number; distance_m: number; ascent_m: number;
  summary: { avg_power?: number; np?: number; max_power?: number; kj?: number; avg_cad?: number; avg_hr?: number; max_speed?: number; zones?: number[]; laps?: { s: number; m: number }[] };
  points?: Point[];
};
export const autoName = (t: number) => { const h = new Date(t).getHours(); return h < 12 ? "Salida de la mañana" : h < 18 ? "Salida de la tarde" : "Salida de la noche"; };
export function toRide(L: Live, points: Point[]): Ride {
  while (points.length > 60000) points = points.filter((_, i) => i % 2 === 0);
  const r = (v: number | null) => (v == null ? undefined : Math.round(v));
  return {
    client_id: L.id, name: autoName(L.start),
    started_at: L.start, moving_s: Math.round(L.moving), gap_s: Math.round(L.gap), distance_m: Math.round(L.dist), ascent_m: Math.round(L.asc),
    summary: { avg_power: r(mean(L.p)), np: r(normalized(L)), max_power: L.p.n ? r(L.maxP) : undefined, kj: L.p.n ? r(L.kj) : undefined,
      avg_cad: r(mean(L.c)), avg_hr: r(mean(L.h)), max_speed: Math.min(60, Math.round(L.maxS * 100) / 100), zones: L.p.n ? L.zones.map(Math.round) : [], laps: L.laps },
    points,
  };
}

export function toGpx(r: Ride) {
  const esc = (s: string) => s.replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`);
  const pts = (r.points ?? []).filter(p => p[1] != null).map(([t, la, lo, e, w, c, h]) =>
    `<trkpt lat="${la}" lon="${lo}">${e != null ? `<ele>${e}</ele>` : ""}<time>${new Date(t).toISOString()}</time>` +
    `<extensions>${w != null ? `<power>${w}</power>` : ""}<g:TrackPointExtension>${h != null ? `<g:hr>${h}</g:hr>` : ""}${c != null ? `<g:cad>${c}</g:cad>` : ""}</g:TrackPointExtension></extensions></trkpt>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="VelOAtech" xmlns="http://www.topografix.com/GPX/1/1" xmlns:g="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>${esc(r.name)}</name><trkseg>${pts.join("")}</trkseg></trk></gpx>`;
}
