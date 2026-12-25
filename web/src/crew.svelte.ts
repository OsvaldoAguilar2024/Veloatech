/** Grupo en curso: se pregunta al servidor cada pocos segundos, solo con la app a la vista. */
import { ApiError, call } from "./api"; import { readCode, type Crew, type Spot } from "./crew";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* */ } };
class Store {
  g = $state.raw<Crew | null>(null); ok = $state(0); // última respuesta del servidor
  hide = $state(get("crew-hide") === "1"); invite = $state<string | null>(null);
}
export const crew = new Store();
/** Mis últimos 90 segundos, solo en memoria. */
export const hist: Spot[] = [];
export function mark(lat: number, lon: number, t: number) { if (hist[hist.length - 1]?.t !== t) hist.push({ t, at: [lat, lon] }); while (hist.length && t - hist[0].t > 90e3) hist.shift(); }
export const HOW = 10e3;
let busy = false, next = 0, pub = false, rolling = false;
type R = { group: Crew | null };
function take(r: R) { const had = crew.g; crew.g = r.group; crew.ok = Date.now(); set("crew", r.group ? "1" : null); if (!r.group) { setHideLocal(false); set("crew-off", null); } return had && !r.group; }
function setHideLocal(v: boolean) { crew.hide = v; set("crew-hide", v ? "1" : null); }
const wait = async () => { while (busy) await new Promise(r => setTimeout(r, 50)); };
/** Los cambios pasan de a uno, para que una posición en camino no pise un «ocultar». */
async function one<T>(fn: () => Promise<T>): Promise<T> { await wait(); busy = true; try { return await fn(); } finally { busy = false; } }

export const createCrew = (name: string) => one(async () => { take(await call<R>("POST", "group", { name, accept: true })); setHideLocal(false); set("crew-off", null); });
export const joinCrew = (code: string) => one(async () => { take(await call<R>("POST", "group/join", { code, accept: true })); setHideLocal(false); set("crew-off", null); dropInvite(); });
export const leaveCrew = (all = false) => one(async () => { await call("DELETE", "group" + (all ? "?all=1" : "")); take({ group: null }); pub = false; });
export const kick = (id: number) => one(async () => { take(await call<R>("POST", "group/kick", { id })); });
export const peek = (code: string) => call<{ name: string; by: string; n: number; joined: boolean }>("GET", "group/" + code);
/** Dejar de compartir sin salir. Si no hay señal, se borra apenas vuelva. */
export function hideMe(v: boolean) { setHideLocal(v); set("crew-off", v ? "hide" : null); next = 0; }
/** Al terminar o descartar la salida se borra mi posición. */
export function crewDone() { if (crew.g || get("crew")) { set("crew-off", "done"); next = 0; } pub = false; }

/** Una vez por segundo. Devuelve lo que haya que avisar. */
export async function crewTick(live: boolean, at: { lat: number; lon: number; t: number } | null, home: boolean): Promise<string | null> {
  const now = Date.now();
  if (live !== rolling) { rolling = live; next = 0; } // Al arrancar, el grupo me ve de una vez.
  if (busy || now < next || document.hidden || !get("crew") || !(live || home || get("crew-off"))) return null;
  if (live && !crew.hide && get("crew-off") === "done") set("crew-off", null); // Empezó otra salida.
  const off = get("crew-off"), fresh = live && !crew.hide && at && now - at.t < 30e3;
  if (off === "hide" && !pub && crew.g?.members.find(m => m.me)?.state === "hide") set("crew-off", null);
  busy = true; next = now + (live ? HOW : 20e3);
  try {
    const sent = get("crew-off"), r = sent ? await call<R>("POST", "group/pos", { off: sent }) : fresh ? await call<R>("POST", "group/pos", { lat: at.lat, lon: at.lon }) : await call<R>("GET", "group");
    if (sent && get("crew-off") === sent) set("crew-off", null);
    pub = !!fresh && !sent;
    return take(r) ? "El grupo terminó" : null;
  } catch (e) { next = now + (e instanceof ApiError && e.status === 401 ? 300e3 : live ? 15e3 : 30e3); return null; }
  finally { busy = false; }
}
/** Otro celular de la misma cuenta pudo unirse: se confirma al abrir. */
export async function loadCrew() { try { await one(async () => { take(await call<R>("GET", "group")); }); } catch { /* sin señal */ } }
export function wipeCrew() { crew.g = null; for (const k of ["crew", "crew-off", "crew-hide", "crew-join"]) set(k, null); crew.hide = false; crew.invite = null; }

// ---------- Invitación ----------
export const link = (code: string) => `${location.origin}/#g=${code}`;
/** El código llega después del #, así que no viaja al servidor ni a otras páginas. Se guarda por si la persona aún debe registrarse. */
export function readInvite() {
  const c = /^#g=/.test(location.hash) ? readCode(location.hash) : null;
  if (/^#g=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  if (c) set("crew-join", `${c} ${Date.now()}`);
  const [code, t] = (get("crew-join") ?? "").split(" ");
  if (code && Date.now() - Number(t) < 864e5) crew.invite = code; else dropInvite();
}
export function dropInvite() { crew.invite = null; set("crew-join", null); }
readInvite(); addEventListener("hashchange", readInvite);
addEventListener("online", () => { next = 0; }); // Lo que quedó pendiente sale apenas vuelva la señal.
