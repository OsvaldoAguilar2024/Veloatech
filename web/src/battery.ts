/** Batería del celular: nivel y cuánto alcanza. Chrome en Android la informa, de 1 en 1 %; iPhone y Firefox no. */
export type Bat = { level: number; charging: boolean; left: number | null };
export type Mark = { v: number; t: number };
/** marks: el momento de cada bajada. shown: lo último que se mostró. rate: gasto habitual en salidas, en nivel por segundo. */
export type Meter = { marks: Mark[]; shown: { s: number; t: number } | null; rate: number | null };
export const newMeter = (rate: number | null = null): Meter => ({ marks: [], shown: null, rate });
const WINDOW = 90 * 60e3, TRUST = 45 * 60; // se mira la última hora y media; el gasto habitual pesa como 45 minutos medidos
/** Gasto medido entre bajadas. El primer nivel no cuenta como bajada: no se sabe cuánto llevaba ese 1 %. */
export function measured(m: Meter, now: number): { used: number; secs: number } | null {
  const drops = m.marks.slice(1).filter(x => now - x.t <= WINDOW); if (drops.length < 2) return null;
  const a = drops[0], b = drops[drops.length - 1]; return { used: a.v - b.v, secs: (b.t - a.t) / 1000 };
}
/** Anota el nivel y devuelve los segundos que quedan, sin brincos. */
export function feed(m: Meter, v: number, now: number): number | null {
  const last = m.marks[m.marks.length - 1];
  if (last && v > last.v + .001) { m.marks = []; m.shown = null; } // se cargó: la cuenta empieza de nuevo
  if (!m.marks.length || v < m.marks[m.marks.length - 1].v - .001) m.marks.push({ v, t: now });
  if (m.marks.length > 60) m.marks.splice(1, m.marks.length - 60);
  const d = measured(m, now), solid = !!d && d.used >= .0399 && d.secs >= 1200;
  if (!solid && !m.rate) return null; // sin historia hacen falta 20 minutos y 4 % de gasto
  const used = d?.used ?? 0, secs = d?.secs ?? 0, r = m.rate ? (used + m.rate * TRUST) / (secs + TRUST) : used / secs; if (r <= 0) return null;
  const s = v / r, was = m.shown ? m.shown.s - (now - m.shown.t) / 1000 : null;
  // Entre bajadas descuenta como un reloj; al medir de nuevo se acerca poco a poco.
  if (was == null) m.shown = { s, t: now }; else if (last && v < last.v - .001) m.shown = { s: Math.max(0, was + (s - was) * .3), t: now };
  return Math.max(0, m.shown!.s - (now - m.shown!.t) / 1000);
}
/** «5:30»: de media en media hora, y de 10 en 10 minutos cuando queda menos de una. */
export function leftText(s: number | null | undefined): string { if (s == null) return "--"; const k = s < 3600 ? 10 : 30, m = Math.floor(s / 60 / k + .25) * k; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; }
/** Rojo hasta 20, amarillo hasta 40, verde de ahí en adelante. */
export const batColor = (p: number) => (p <= 20 ? { bg: "#c62828", ink: "#fff" } : p <= 40 ? { bg: "#ffc400", ink: "#15212a" } : { bg: "#23823d", ink: "#fff" });
export const hasBattery = typeof navigator !== "undefined" && "getBattery" in navigator;
let raw: { level: number; charging: boolean } | null = null, meter: Meter | null = null, id = "", count = 0;
const get = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }, set = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
export function startBattery() { if (hasBattery) (navigator as any).getBattery().then((b: any) => (raw = b)).catch(() => {}); }
/** ride: la salida que se está grabando. Fuera de una salida o en pausa no se mide, porque el gasto es otro. */
export function battery(t: number, ride: string | null): Bat | null {
  if (!raw) return null;
  const v = raw.level;
  if (raw.charging || !ride) { if (raw.charging) { meter = null; id = ""; } return { level: v, charging: raw.charging, left: null }; }
  if (!meter || id !== ride) { const s = get("bat-now"); meter = s?.id === ride && Array.isArray(s.m?.marks) ? s.m : newMeter(get("bat-rate")); id = ride; }
  const n = meter!.marks.length, left = feed(meter!, v, t);
  if (meter!.marks.length !== n || ++count >= 30) {
    count = 0; set("bat-now", { id, m: meter });
    const d = measured(meter!, t); if (d && d.used >= .0499 && d.secs >= 1500) set("bat-rate", d.used / d.secs);
  }
  return { level: v, charging: false, left };
}
