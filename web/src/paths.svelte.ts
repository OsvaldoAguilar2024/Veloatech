/** Ruta elegida y rutas guardadas. Viven solo en este celular, en su propia base para no tocar la de las salidas. */
import { buildPath, climbAt, follow, parseGpx, type Follow, type Path } from "./path";
import type { Point, Ride } from "./engine"; import { movingPoints } from "./coach";
class Nav {
  path = $state.raw<Path | null>(null); pos = $state.raw<Follow | null>(null); list = $state.raw<Path[]>([]);
  v = $state(0); // velocidad promedio reciente, m/s
  climb = $derived(this.path ? climbAt(this.path, this.pos) : -1);
}
export const nav = new Nav();
let conn: Promise<IDBDatabase> | null = null;
const open = () => conn ??= new Promise((ok, no) => { const r = indexedDB.open("ciclo-rutas", 1); r.onupgradeneeded = () => r.result.createObjectStore("paths", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => { conn = null; no(r.error); }; });
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const t = (await open()).transaction("paths", mode), r = fn(t.objectStore("paths")); return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); }
const remember = (id: string | null) => { try { id ? localStorage.setItem("path", id) : localStorage.removeItem("path"); } catch { /* */ } };

export async function loadPaths(uid: number) {
  nav.list = (await tx<Path[]>("readonly", s => s.getAll())).filter(p => p.uid === uid);
  let id: string | null = null; try { id = localStorage.getItem("path"); } catch { /* */ }
  nav.path ??= nav.list.find(p => p.id === id) ?? null;
}
export function pick(p: Path | null) { nav.path = p; nav.pos = null; remember(p?.id ?? null); }
async function keep(p: Path) { await tx("readwrite", s => s.put(p)); nav.list = [...nav.list.filter(x => x.id !== p.id), p]; pick(p); return p; }
export async function addFile(f: File, uid: number) {
  if (f.size > 20e6) throw new Error("El archivo pesa más de 20 MB");
  const { name, pts } = parseGpx(await f.text());
  return keep(buildPath(crypto.randomUUID(), uid, name || f.name.replace(/\.gpx$/i, "").slice(0, 60), pts));
}
export const ridePath = (r: Ride, uid: number) => buildPath("r-" + r.client_id, uid, r.name, movingPoints(r.points ?? []), 120);
export const isBack = (p: Path | null) => !!p?.id.startsWith("back-");
/** Guía de regreso por donde vino. Es temporal: se borra al terminar la salida. */
export const goBack = (points: Point[], uid: number) => keep(buildPath("back-" + uid, uid, "Volver al inicio", movingPoints(points).map(({ s: _s, ...p }) => p).reverse(), 120));
export async function endBack() { const b = nav.list.find(isBack) ?? (isBack(nav.path) ? nav.path : null); if (b) await removePath(b.id); }
export const addRide = (r: Ride, uid: number) => keep(ridePath(r, uid));
export async function removePath(id: string) { await tx("readwrite", s => s.delete(id)); nav.list = nav.list.filter(p => p.id !== id); if (nav.path?.id === id) pick(null); }
export async function wipePaths() { for (const p of nav.list) await tx("readwrite", s => s.delete(p.id)); nav.list = []; pick(null); }
let lastT = 0;
/** Una vez por segundo mientras se rueda. */
export function track(pos: { lat: number; lon: number; t: number } | null, speed: number | null) {
  if (speed != null && speed > .8) nav.v = nav.v ? nav.v + (speed - nav.v) / 45 : speed;
  if (nav.path && pos && pos.t !== lastT) { lastT = pos.t; nav.pos = follow(nav.path, pos, nav.pos); }
}
