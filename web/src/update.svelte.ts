import { limit } from "./api";
/** Versión nueva: compara los archivos abiertos con los que tiene el servidor. */
export const ver = $state({ old: false, busy: false, checked: false, next: "" });
let last = 0;
export async function checkVersion(force = false): Promise<boolean | null> {
  if (!import.meta.env.PROD || (!force && Date.now() - last < 300e3)) return null;
  try {
    const r = await fetch("/version.json", { cache: "no-store", signal: limit(8000) }), { files, version } = await r.json() as { files: string[]; version?: string };
    if (!r.ok || !files?.length) return null;
    last = Date.now(); ver.checked = true; ver.next = version ?? "";
    ver.old = !files.every(f => document.querySelector(`[src$="${f}"],[href$="${f}"]`));
    if (!ver.old) sessionStorage.removeItem("updated");
    return ver.old;
  } catch { return null; } // Sin conexión: se revisa después.
}
/** Baja la versión nueva y recarga. Las salidas y rutas guardadas en el celular no se tocan. */
export async function update() {
  ver.busy = true;
  try {
    const reg = await navigator.serviceWorker?.getRegistration(), again = sessionStorage.getItem("updated") === "1";
    if (reg) {
      await reg.update();
      for (let i = 0; i < 100 && (reg.installing || reg.waiting); i++) await new Promise(r => setTimeout(r, 200));
      if (again) { await reg.unregister(); for (const k of await caches.keys()) await caches.delete(k); } // Segundo intento: descarga todo de nuevo.
    }
    sessionStorage.setItem("updated", "1");
    location.reload();
  } catch { ver.busy = false; throw new Error("No se pudo actualizar. Revisa tu conexión e intenta de nuevo."); }
}
