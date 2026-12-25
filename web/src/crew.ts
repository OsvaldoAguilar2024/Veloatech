/** Rodada en grupo: cálculos puros sobre las posiciones de los compañeros. */
import { haversine } from "./engine"; import { nf } from "./format"; import type { Path } from "./path";
export type Mate = { id: number; name: string; me: boolean; owner: boolean; state: "wait" | "on" | "hide" | "done"; lat: number | null; lon: number | null; ago: number | null; race?: boolean; at?: number | null; s?: number | null };
export type Crew = { code: string; name: string; alto?: string; hill?: { name: string } | null; mine: boolean; expires: number; members: Mate[] };
export type LL = [number, number];
export type Gap = { m: number; side: "" | "adelante" | "atrás" };
export const COLORS = ["#c2410c", "#7c3aed", "#15803d", "#be185d", "#92600a", "#0f766e"];
export const color = (id: number) => COLORS[id % COLORS.length];
export const initials = (n: string) => n.split(/\s+/).slice(0, 2).map(x => x[0] ?? "").join("").toUpperCase();
/** Sin posición nueva hace más de un minuto: se muestra atenuado y con la hora. */
export const OLD = 60;
const far = (a: LL, b: LL) => haversine({ lat: a[0], lon: a[1], ele: null, t: 0 }, { lat: b[0], lon: b[1], ele: null, t: 0 });
const NEAR = 40;

/** Distancia por la vía cuando se puede saber: por la ruta cargada, o por lo que yo ya recorrí. Si no, en línea recta y sin decir el lado. */
export function gap(me: LL, him: LL, track: LL[], path: Path | null, d: number | null): Gap {
  const line = far(me, him);
  if (line < 30) return { m: line, side: "" };
  if (path && d != null) {
    let best: number | null = null;
    for (let i = 0; i < path.lat.length; i++) { const at = i * path.step; if ((best == null || Math.abs(at - d) < Math.abs(best - d)) && far(him, [path.lat[i], path.lon[i]]) < NEAR) best = at; }
    if (best != null) return { m: Math.max(line, Math.abs(best - d)), side: best > d ? "adelante" : "atrás" };
  }
  // Yo puedo estar unos puntos antes del final: se compara dónde iba cuando el compañero mandó su posición.
  const t = track.slice(-4000);
  let s = -1, best = Infinity;
  for (let i = t.length - 1; i >= Math.max(0, t.length - 200); i--) { const x = far(me, t[i]); if (x < best) { best = x; s = i; } }
  if (s >= 0 && best < 100) for (const [way, side] of [[-1, "atrás"], [1, "adelante"]] as const) {
    let sum = 0;
    for (let i = s; i >= 0 && i < t.length; i += way) { if (i !== s) sum += far(t[i], t[i - way]); if (far(him, t[i]) < NEAR) return { m: Math.max(line, sum), side }; }
  }
  return { m: line, side: "" };
}
/** Dónde iba yo en ese momento. Así dos que van juntos no se ven atrás el uno al otro. */
export type Spot = { t: number; at: LL };
export function when(hist: Spot[], t: number): LL | null { let b: Spot | null = null; for (const h of hist) if (!b || Math.abs(h.t - t) < Math.abs(b.t - t)) b = h; return b?.at ?? null; }
export function mateGap(m: Mate, ok: number, here: LL, hist: Spot[], track: LL[], path: Path | null, d: number | null): Gap {
  const ago = m.ago ?? 0, me = ago <= 60 ? when(hist, ok - ago * 1000) ?? here : here;
  return gap(me, [m.lat!, m.lon!], track, path, d == null ? null : Math.max(0, d - far(here, me)));
}
export const gapText = (g: Gap) => (g.m < 30 ? "Contigo" : `${g.side ? "" : "a "}${g.m < 1000 ? `${nf(Math.round(g.m / 10) * 10)} m` : `${nf(g.m / 1000, 1)} km`}${g.side ? ` ${g.side}` : ""}`);
export const agoText = (s: number) => (s < 90 ? `hace ${Math.round(s)} s` : s < 5400 ? `hace ${Math.round(s / 60)} min` : `hace ${Math.round(s / 3600)} h`);

/** Avisa una vez cuando alguien que venía cerca se separa. Se rearma al volver a estar cerca. */
export function splits(near: Map<number, boolean>, list: { mate: Mate; gap: Gap }[]): string[] {
  const out: string[] = [];
  for (const { mate, gap: g } of list) {
    if (g.m < 500) near.set(mate.id, true);
    else if (g.m > 1000 && near.get(mate.id)) { near.set(mate.id, false); out.push(g.side === "atrás" ? `${mate.name} quedó a más de un kilómetro` : `${mate.name} está a más de un kilómetro`); }
  }
  return out;
}
/** Acepta el código solo o el enlace completo. */
export function readCode(s: string): string | null { const c = (s.match(/#g=([A-Za-z0-9]+)/)?.[1] ?? s).replace(/[\s-]/g, "").toUpperCase(); return /^[2-9A-HJKMNP-Z]{8}$/.test(c) ? c : null; }
