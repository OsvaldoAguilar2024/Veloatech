/** Cronómetro de la subida y clasificación del grupo. Cálculos puros. */
import type { Alto, LL } from "./altos"; import type { Mate } from "./crew";
export const WIDE = 45, TIE = 2; // metros a cada lado de la vía; segundos que el GPS no alcanza a distinguir
const sizes = new WeakMap<LL[], number[]>();
const rad = Math.PI / 180, dy = 110574, dx = (la: number) => 111320 * Math.cos(la * rad);
function cum(p: LL[]) { let d = sizes.get(p); if (!d) { d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot((p[i][0] - p[i - 1][0]) * dy, (p[i][1] - p[i - 1][1]) * dx(p[i][0]))); sizes.set(p, d); } return d; }
export const size = (p: LL[]) => cum(p)[p.length - 1] ?? 0;
/** Metros recorridos por la vía hasta el punto más cercano, y a cuánto está de ella. */
export function along(p: LL[], la: number, lo: number): { d: number; off: number } {
  const D = cum(p), k = dx(la); let off = Infinity, d = 0;
  for (let i = 1; i < p.length; i++) {
    const ax = (p[i - 1][1] - lo) * k, ay = (p[i - 1][0] - la) * dy, bx = (p[i][1] - lo) * k, by = (p[i][0] - la) * dy, L = (bx - ax) ** 2 + (by - ay) ** 2;
    const f = L ? Math.min(1, Math.max(0, -(ax * (bx - ax) + ay * (by - ay)) / L)) : 0, x = Math.hypot(ax + f * (bx - ax), ay + f * (by - ay));
    if (x < off) { off = x; d = D[i - 1] + f * (D[i] - D[i - 1]); }
  }
  return { d, off };
}
/** t0: hora en que cruzó la salida. seen: décimas de la subida que ha hecho hacia arriba. */
export type Race = { t0: number | null; seen: number; last: { d: number; t: number } | null };
export const newRace = (): Race => ({ t0: null, seen: 0, last: null });
const bits = (n: number) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
/** Un punto del GPS. Devuelve la llegada cuando cruza la meta subiendo, con la hora interpolada entre los dos puntos. */
export function climb(r: Race, a: Alto, la: number, lo: number, t: number): { at: number; s: number | null } | null {
  const { d, off } = along(a.pts, la, lo), p = r.last;
  if (off > WIDE) return null;
  if (p && t <= p.t) return null;
  r.last = { d, t };
  if (!p || t - p.t > 30e3 || d <= p.d) return null; // Sin punto anterior, con un hueco largo o bajando no se puede medir.
  const cross = (x: number) => p.t + (t - p.t) * (x - p.d) / (d - p.d);
  if (p.d < a.a && d >= a.a) { r.t0 = cross(a.a); r.seen = 0; }
  for (let x = Math.max(p.d, a.a); x < Math.min(d, a.b); x += 20) r.seen |= 1 << Math.min(9, Math.floor((x - a.a) / (a.b - a.a) * 10));
  if (p.d >= a.b || d < a.b || bits(r.seen) < 7) return null; // Hay que haber subido de verdad, no solo pasar por la meta.
  const at = cross(a.b), s = r.t0 != null ? (at - r.t0) / 1000 : null;
  return { at: Math.round(at), s: s != null && s >= 60 && s <= 21600 ? Math.round(s * 10) / 10 : null };
}

export type Row = { m: Mate; place: number; gap: number; best: boolean };
/** Por orden de llegada. Quien llega a menos de 2 segundos del anterior comparte puesto, hasta 2 s del primero de ese puesto. */
export function podium(ms: Mate[]): Row[] {
  const on = ms.filter(m => m.race && m.at != null).sort((a, b) => a.at! - b.at!), timed = on.filter(m => m.s != null), top = timed.length > 1 ? Math.min(...timed.map(m => m.s!)) : null;
  let place = 0, head = 0;
  return on.map((m, i) => { if (!i || (m.at! - head) / 1000 >= TIE) { place = i + 1; head = m.at!; } return { m, place, gap: place === 1 ? 0 : (m.at! - on[0].at!) / 1000, best: top != null && m.s === top }; });
}
export const gapShort = (s: number) => { const x = Math.round(s); return x < 60 ? `${x} s` : x < 3600 ? `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}` : `${Math.floor(x / 3600)} h ${Math.floor(x / 60) % 60} min`; };
/** Para la voz: 14 minutos 32 segundos. */
export const said = (s: number) => { const x = Math.round(s), m = Math.floor(x / 60), r = x % 60; return [m ? `${m} minuto${m === 1 ? "" : "s"}` : "", r || !m ? `${r} segundo${r === 1 ? "" : "s"}` : ""].filter(Boolean).join(" "); };
const NTH = ["", "Primero", "Segundo", "Tercero", "Cuarto", "Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo"];
/** Mi puesto en palabras, frente al de adelante. */
export function standing(rows: Row[], art: string): string | null {
  const i = rows.findIndex(r => r.m.me); if (i < 0) return null;
  const end = (t: string) => t.replace(/\.*$/, "."), me = rows[i], tie = rows.find(r => r.place === me.place && r !== me), n = NTH[me.place] ?? `Puesto ${me.place}`;
  if (tie) return end(`${n}, con el mismo tiempo de ${tie.m.name}`);
  if (me.place === 1) return `Primero en ${art}. La copa es tuya.`;
  const up = rows[i - 1]; return end(`${n}, a ${said((me.m.at! - up.m.at!) / 1000)} de ${up.m.name}`);
}
