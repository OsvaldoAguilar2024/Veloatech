/** Batería del celular: nivel y cuánto alcanza con el gasto de esta salida. Chrome en Android la informa; iPhone y Firefox no. */
export type Bat = { level: number; charging: boolean; left: number | null };
type Mark = { v: number; t: number };
/** Segundos que quedan. Necesita 10 minutos y 3 puntos de gasto para no inventar. */
export function timeLeft(from: Mark | null, now: Mark): number | null {
  if (!from) return null;
  const used = from.v - now.v, s = (now.t - from.t) / 1000;
  return used < .0299 || s < 600 ? null : now.v * s / used;
}
/** Rojo hasta 20, amarillo hasta 40, verde de ahí en adelante. */
export const batColor = (p: number) => (p <= 20 ? { bg: "#c62828", ink: "#fff" } : p <= 40 ? { bg: "#ffc400", ink: "#15212a" } : { bg: "#23823d", ink: "#fff" });
export const hasBattery = typeof navigator !== "undefined" && "getBattery" in navigator;
let raw: { level: number; charging: boolean } | null = null, from: Mark | null = null;
export function startBattery() { if (hasBattery) (navigator as any).getBattery().then((b: any) => (raw = b)).catch(() => {}); }
export function battery(t: number): Bat | null {
  if (!raw) return null;
  const v = raw.level;
  // Cargando, o si el nivel subió, la cuenta empieza de nuevo.
  if (raw.charging) from = null; else if (!from || v > from.v) from = { v, t };
  return { level: v, charging: raw.charging, left: timeLeft(from, { v, t }) };
}
