/** Altos creados por el ciclista. Viven en su cuenta. */
import { call } from "./api"; import { own, type Alto, type LL, type Own } from "./altos"; import { eleAt, type Climb, type Path } from "./path"; import { size } from "./podium"; import { haversine } from "./engine";
export const my = $state({ list: [] as Alto[] });
const sort = (l: Alto[]) => l.sort((a, b) => a.name.localeCompare(b.name, "es"));
export async function loadAltos() { try { my.list = sort((await call<{ altos: Own[] }>("GET", "altos")).altos.map(own)); } catch { /* sin señal: quedan los que había */ } }
export async function saveAlto(x: Omit<Own, "id">) { const a = own((await call<{ alto: Own }>("POST", "altos", x)).alto); my.list = sort([...my.list, a]); return a; }
export async function removeAlto(id: string) { await call("DELETE", "altos/" + id.slice(1)); my.list = my.list.filter(a => a.id !== id); }

/** Metros alrededor del comienzo y del final de la salida que nunca se comparten: ahí suele estar la casa. */
export const HOME = 200;
const far = (p: Path, i: number, j: number) => haversine({ lat: p.lat[i], lon: p.lon[i], ele: null, t: 0 }, { lat: p.lat[j], lon: p.lon[j], ele: null, t: 0 });
/** Hasta dónde se pueden mover la salida y la meta de una subida, en metros de la ruta. cut: se recortó por estar cerca de la casa. */
export function limits(p: Path, c: Climb): { lo: number; hi: number; cut: boolean } | null {
  const n = p.lat.length, ok = (i: number) => far(p, i, 0) > HOME && far(p, i, n - 1) > HOME, A = Math.round(c.a / p.step), B = Math.min(n - 1, Math.round(c.b / p.step)), X = Math.round(650 / p.step);
  // El tramo libre más largo dentro de la subida, y desde ahí hacia los lados.
  let s = -1, e = -1; for (let i = A; i <= B; i++) if (ok(i)) { let j = i; while (j < B && ok(j + 1)) j++; if (j - i > e - s || s < 0) { s = i; e = j; } i = j; }
  if (s < 0) return null;
  const cut = s > A || e < B;
  while (s > Math.max(0, A - X) && ok(s - 1)) s--; while (e < Math.min(n - 1, B + X) && ok(e + 1)) e++;
  return (e - s) * p.step >= 620 ? { lo: s * p.step, hi: e * p.step, cut } : null;
}
export const LEAD = 60, TAIL = 40; // vía mínima antes de la salida y después de la meta, para detectar el cruce
/** Quita puntos que se desvían menos de 4 m de la recta. Conserva los extremos. */
function thin(q: LL[]): LL[] {
  if (q.length < 3) return q;
  const k = 111320 * Math.cos(q[0][0] * Math.PI / 180), [a, b] = [q[0], q[q.length - 1]], ux = (b[1] - a[1]) * k, uy = (b[0] - a[0]) * 110574, L = ux * ux + uy * uy; let m = 0, at = 0;
  for (let i = 1; i < q.length - 1; i++) { const x = (q[i][1] - a[1]) * k, y = (q[i][0] - a[0]) * 110574, f = L ? Math.min(1, Math.max(0, (x * ux + y * uy) / L)) : 0, d = Math.hypot(x - f * ux, y - f * uy); if (d > m) { m = d; at = i; } }
  return m < 4 ? [a, b] : [...thin(q.slice(0, at + 1)).slice(0, -1), ...thin(q.slice(at))];
}
/** El alto listo para guardar: un poco de vía antes y después, y la salida y la meta medidas sobre ese mismo trazado. */
export function build(p: Path, a: number, b: number, lim: { lo: number; hi: number }): Omit<Own, "id" | "name"> {
  const i = (m: number) => Math.round(m / p.step), cut = (x: number, y: number) => { const o: LL[] = []; for (let k = i(x); k <= i(y); k++) o.push([+p.lat[k].toFixed(6), +p.lon[k].toFixed(6)]); return thin(o); };
  const A = cut(Math.max(lim.lo, a - 150), a), B = cut(a, b), C = cut(b, Math.min(lim.hi, b + 100)), pts = [...A.slice(0, -1), ...B.slice(0, -1), ...C];
  return { pts, a: Math.round(size(A)), b: Math.round(size(A) + size(B)), gain: Math.round(eleAt(p, b)! - eleAt(p, a)!) };
}
