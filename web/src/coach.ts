/** Avisos de la salida: qué decir y cuándo. Cálculo puro; la voz vive en voice.svelte.ts. */
import { haversine, type Live, type Point } from "./engine";
import type { Follow, Path } from "./path";
export type Prefs = { on: boolean; show: boolean; km: number; drink: number; eat: number; hr: number }; // km; minutos; minutos; ppm. 0 = apagado
export const PREFS: Prefs = { on: false, show: true, km: 5, drink: 20, eat: 45, hr: 0 };
export type Memo = { dist: number; moving: number; high: number; told: number; off: number; lost: boolean; back: boolean; done: boolean };
export const memo = (L: Live): Memo => ({ dist: L.dist, moving: L.moving, high: 0, told: -1e9, off: 0, lost: false, back: false, done: false });

const pl = (n: number, s: string) => `${n} ${s}${n === 1 ? "" : "s"}`;
export function spoken(s: number): string {
  s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  if (h) return pl(h, "hora") + (m ? ` ${pl(m, "minuto")}` : "");
  if (m >= 10 || (m && !x)) return pl(m, "minuto");
  return m ? `${pl(m, "minuto")} ${pl(x, "segundo")}` : pl(x, "segundo");
}
const crossed = (a: number, b: number, every: number) => every > 0 && Math.floor(b / every) > Math.floor(a / every);

// ---------- Contra ti mismo ----------
export const tmAt = (p: Path, d: number) => { const t = p.tm!, x = Math.min(t.length - 1, Math.max(0, d / p.step)), i = Math.min(Math.floor(x), t.length - 2); return t[i] + (t[i + 1] - t[i]) * (x - i); };
export type Rival = { diff: number; me: number; him: number }; // diff en segundos: positivo, vas adelante
export function rival(p: Path, f: Follow | null, moving: number, base: number): Rival | null {
  if (!p.tm || !f || f.off || f.back > 250) return null;
  const mine = moving - base; let lo = 0, hi = p.tm.length - 1;
  while (lo < hi) { const k = (lo + hi + 1) >> 1; if (p.tm[k] <= mine) lo = k; else hi = k - 1; }
  return { diff: tmAt(p, f.d) - mine, me: f.d, him: Math.min(lo * p.step, p.total) };
}
export const ahead = (d: number) => (Math.abs(d) < 3 ? "Vas igual que la vez pasada" : `Vas ${spoken(Math.abs(d))} ${d > 0 ? "adelante" : "atrás"}`);

/** Segundos en movimiento en cada punto con ubicación, sin las paradas. */
export function movingPoints(points: Point[]) {
  const out: { lat: number; lon: number; ele: number | null; s: number }[] = []; let s = 0, t = 0;
  for (const p of points) {
    const dt = t ? (p[0] - t) / 1000 : 0; t = p[0];
    if (p[1] == null || p[2] == null || (p[7] != null && p[7] <= .8)) continue;
    const q = { lat: p[1], lon: p[2], ele: p[3], s: 0 }, z = out[out.length - 1];
    if (dt <= 6 || (z && haversine({ ...z, t: 0 }, { ...q, t: 0 }) / dt > .8)) s += dt;
    out.push({ ...q, s });
  }
  return out;
}

/** Lo que hay que avisar en este segundo. */
export function tick(m: Memo, L: Live, now: { hr: number | null; dt?: number }, p: Prefs, path: Path | null, pos: Follow | null, r: Rival | null): string[] {
  const out: string[] = [], dt = now.dt ?? 1;
  if (crossed(m.dist, L.dist, p.km * 1000)) {
    const v = L.moving > 0 ? Math.round(L.dist / L.moving * 3.6) : 0;
    out.push(`Kilómetro ${Math.floor(L.dist / 1000)}. Promedio ${v}. Tiempo ${spoken(L.moving)}.${r && !m.done ? ` ${ahead(r.diff)}.` : ""}`);
  }
  const water = crossed(m.moving, L.moving, p.drink * 60), food = crossed(m.moving, L.moving, p.eat * 60);
  if (water || food) out.push(water && food ? "Toma agua y come algo." : water ? "Toma agua." : "Come algo.");
  if (p.hr && now.hr != null && now.hr >= p.hr) { m.high += dt; if (m.high >= 10 && L.moving - m.told > 120) { m.told = L.moving; out.push(`Pulso alto: ${now.hr}.`); } } else m.high = 0;
  if (path && pos && !m.done) {
    if (pos.off) { m.off += dt; if (m.off >= 12 && !m.lost && pos.d > 0) { m.lost = true; out.push("Te saliste de la ruta."); } }
    else { m.off = 0; if (m.lost) { m.lost = false; out.push("De nuevo en la ruta."); } }
    const wrong = pos.back > 250; if (wrong && !m.back) out.push("Vas en sentido contrario a la ruta."); m.back = wrong;
    if (!pos.off && pos.d > path.total - 40 && m.dist > 200) { m.done = true; out.push(path.id.startsWith("back-") ? "Llegaste al punto de inicio." : r && Math.abs(r.diff) >= 3 ? `Terminaste la ruta ${spoken(Math.abs(r.diff))} más ${r.diff > 0 ? "rápido" : "lento"} que la vez pasada.` : "Terminaste la ruta."); }
  }
  m.dist = L.dist; m.moving = L.moving;
  return out;
}
