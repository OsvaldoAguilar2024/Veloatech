/** Guardado en el celular. La salida en curso se escribe por bloques para no perderla si algo se cierra. */
import type { Live, Point, Ride } from "./engine";
export type Stored = Ride & { uid: number; synced: 0 | 1; rejected?: string };
let conn: Promise<IDBDatabase> | null = null;
const open = () => conn ??= new Promise((ok, no) => {
  const r = indexedDB.open("ciclo", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("rides", { keyPath: "client_id" }); r.result.createObjectStore("chunks", { autoIncrement: true }); r.result.createObjectStore("active"); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { conn = null; no(r.error); };
});
async function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (s: (n: string) => IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const t = (await open()).transaction(stores, mode), r = fn(n => t.objectStore(n));
  return new Promise((ok, no) => { t.oncomplete = () => ok((r as IDBRequest<T>)?.result); t.onerror = t.onabort = () => no(t.error); });
}
export const saveActive = (L: Live, pts: Point[]) => tx<any>(["active", "chunks"], "readwrite", s => { if (pts.length) s("chunks").add(pts); s("active").put(L, "live"); });
export const loadActive = () => tx<Live | undefined>(["active"], "readonly", s => s("active").get("live"));
export const loadPoints = async () => (await tx<Point[][]>(["chunks"], "readonly", s => s("chunks").getAll())).flat();
export const clearActive = () => tx<any>(["active", "chunks"], "readwrite", s => { s("active").clear(); s("chunks").clear(); });
/** Pasa la salida en curso al historial en una sola operación: queda en uno u otro, nunca en ninguno. */
export const finishActive = (r: Stored) => tx<any>(["active", "chunks", "rides"], "readwrite", s => { s("rides").put(r); s("active").clear(); s("chunks").clear(); });
export const putRide = (r: Stored) => tx<any>(["rides"], "readwrite", s => { s("rides").put(r); });
export const delRide = (id: string) => tx<any>(["rides"], "readwrite", s => { s("rides").delete(id); });
export const getRide = (id: string) => tx<Stored | undefined>(["rides"], "readonly", s => s("rides").get(id));
export const allRides = async (uid: number) => (await tx<Stored[]>(["rides"], "readonly", s => s("rides").getAll())).filter(r => r.uid === uid);
