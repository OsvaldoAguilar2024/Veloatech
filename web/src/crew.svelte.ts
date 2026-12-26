/** Grupo en curso: se pregunta al servidor cada pocos segundos, solo con la app a la vista. */
import { ApiError, call } from "./api"; import { readCode, type Crew, type Spot } from "./crew"; import { altoOf, art, isOwn, own, toArt, type Alto, type Own } from "./altos"; import { climb, newRace, podium, said, standing, type Race } from "./podium";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* */ } };
const cached = (): Alto | null => { try { return JSON.parse(get("crew-hill") ?? "null"); } catch { return null; } };
class Store {
  g = $state.raw<Crew | null>(null); ok = $state(0); // última respuesta del servidor
  hide = $state(get("crew-hide") === "1"); invite = $state<string | null>(null); top = $state(0); // cuándo coroné
  hill = $state.raw<Alto | null>(cached()); // el alto creado por el organizador, con su trazado
}
export const crew = new Store();
/** El alto del grupo. Si es propio y el trazado no ha bajado, por ahora solo se sabe el nombre. */
export const hillOf = (g: Crew | null | undefined): Alto | null => !g?.alto ? null : !isOwn(g.alto) ? altoOf(g.alto) : crew.hill?.id === g.alto ? crew.hill : g.hill ? { id: g.alto, name: g.hill.name, art: art(g.hill.name), from: "", a: 0, b: 0, pts: [] } : null;
let hillNext = 0;
/** El trazado se baja una sola vez y queda guardado, para poder competir sin señal. */
async function loadHill() {
  const id = crew.g?.alto; if (!isOwn(id) || crew.hill?.id === id || Date.now() < hillNext) return;
  hillNext = Date.now() + 15e3;
  try { const o = (await call<{ hill: Own | null }>("GET", "group/hill")).hill; if (o) { crew.hill = own(o); set("crew-hill", JSON.stringify(crew.hill)); } hillNext = 0; } catch { /* se intenta de nuevo */ }
}
/** Mis últimos 90 segundos, solo en memoria. */
export const hist: Spot[] = [];
export function mark(lat: number, lon: number, t: number) { if (hist[hist.length - 1]?.t !== t) hist.push({ t, at: [lat, lon] }); while (hist.length && t - hist[0].t > 90e3) hist.shift(); }
export const HOW = 10e3;
let busy = false, next = 0, pub = false, rolling = false;
type R = { group: Crew | null };
function take(r: R) { const had = crew.g; keepRace(r.group); crew.g = r.group; crew.ok = Date.now(); void loadHill(); set("crew", r.group ? "1" : null); if (!r.group) { setHideLocal(false); set("crew-off", null); } return had && !r.group; }
function setHideLocal(v: boolean) { crew.hide = v; set("crew-hide", v ? "1" : null); }
const wait = async () => { while (busy) await new Promise(r => setTimeout(r, 50)); };
/** Los cambios pasan de a uno, para que una posición en camino no pise un «ocultar». */
async function one<T>(fn: () => Promise<T>): Promise<T> { await wait(); busy = true; try { return await fn(); } finally { busy = false; } }

export const createCrew = (name: string, alto = "", race = false) => one(async () => { take(await call<R>("POST", "group", { name, accept: true, alto, race })); setHideLocal(false); set("crew-off", null); });
export const joinCrew = (code: string, race = false) => one(async () => { take(await call<R>("POST", "group/join", { code, accept: true, race })); setHideLocal(false); set("crew-off", null); dropInvite(); });
export const leaveCrew = (all = false) => one(async () => { await call("DELETE", "group" + (all ? "?all=1" : "")); take({ group: null }); pub = false; });
export const kick = (id: number) => one(async () => { take(await call<R>("POST", "group/kick", { id })); });
export const setAlto = (alto: string, race: boolean) => one(async () => { take(await call<R>("POST", "group/alto", { alto, race })); });
export const setRace = (on: boolean) => one(async () => { take(await call<R>("POST", "group/race", { on })); });
export const peek = (code: string) => call<{ name: string; by: string; alto: string; hill: string | null; n: number; joined: boolean }>("GET", "group/" + code);
/** Dejar de compartir sin salir. Si no hay señal, se borra apenas vuelva. */
export function hideMe(v: boolean) { setHideLocal(v); set("crew-off", v ? "hide" : null); next = 0; }
/** Al terminar o descartar la salida se borra mi posición. */
export function crewDone() { if (crew.g || get("crew")) { set("crew-off", "done"); next = 0; } pub = false; }

// ---------- Competencia en el alto ----------
/** Mi subida en curso y la llegada por enviar. Vive en el celular: si se cierra la página o no hay señal, no se pierde. */
type Mine = { code: string; alto: string; r: Race; top: { at: number; s: number | null } | null; sent: boolean };
let mine: Mine | null = (() => { try { return JSON.parse(get("crew-race") ?? "null"); } catch { return null; } })();
const saveMine = () => set("crew-race", mine && JSON.stringify(mine));
function keepRace(g: Crew | null) {
  const me = g?.members.find(m => m.me), on = !!g?.alto && !!me?.race;
  if (!on) { if (mine) { mine = null; saveMine(); } crew.top = 0; return; }
  if (!mine || mine.code !== g!.code || mine.alto !== g!.alto) { mine = { code: g!.code, alto: g!.alto!, r: newRace(), top: null, sent: false }; saveMine(); }
  if (me!.at != null && !mine.sent) { mine.sent = true; mine.top ??= { at: me!.at, s: me!.s ?? null }; saveMine(); } // Ya estaba registrada, quizá desde otro celular.
}
/** Cada punto bueno del GPS mientras grabo. Devuelve qué decir al coronar. */
export function raceFix(la: number, lo: number, t: number): string | null {
  if (!mine || mine.top) return null;
  const a = isOwn(mine.alto) ? (crew.hill?.id === mine.alto ? crew.hill : null) : altoOf(mine.alto); if (!a) return null;
  const was = mine.r.t0, seen = mine.r.seen, x = climb(mine.r, a, la, lo, t);
  if (x) { mine.top = x; saveMine(); next = 0; crew.top = Date.now(); return `Coronaste ${a.art}${x.s != null ? ` en ${said(x.s)}` : ""}.`; }
  if (mine.r.t0 !== was) { saveMine(); return `Arranca la subida ${toArt(a.art)}. Suerte.`; }
  if (mine.r.seen !== seen) saveMine();
  return null;
}
let told = "", heardIds = new Set<number>();
/** Qué cambió en la clasificación desde la última vez: mi puesto, o alguien que llegó después. */
export function raceNews(): string[] {
  const g = crew.g, a = hillOf(g), me = g?.members.find(m => m.me); if (!g || !a || me?.at == null) return [];
  const rows = podium(g.members), key = `${g.code} ${a.id}`, out: string[] = [], fresh = told !== key;
  const i = rows.findIndex(r => r.m.me), place = rows[i].place;
  if (fresh) { told = key; heardIds = new Set(); if (crew.top && Date.now() - crew.top < 600e3) { const t = standing(rows, a.art); if (t) out.push(t); } }
  else for (const r of rows) if (!r.m.me && !heardIds.has(r.m.id)) {
    const s = (r.m.at! - me.at) / 1000;
    out.push(s >= 0 ? `${r.m.name} llegó ${s < 2 ? "contigo" : `a ${said(s)} de ti`}.` : `${r.m.name} había llegado antes, por ${said(-s)}. Quedas de puesto ${place}.`);
  }
  rows.forEach(r => heardIds.add(r.m.id));
  return out;
}

/** Una vez por segundo. Devuelve lo que haya que avisar. */
export async function crewTick(live: boolean, at: { lat: number; lon: number; t: number } | null, home: boolean): Promise<string | null> {
  const now = Date.now();
  if (live !== rolling) { rolling = live; next = 0; } // Al arrancar, el grupo me ve de una vez.
  if (busy || now < next || document.hidden || !get("crew") || !(live || home || get("crew-off") || (mine?.top && !mine.sent))) return null;
  if (live && !crew.hide && get("crew-off") === "done") set("crew-off", null); // Empezó otra salida.
  const off = get("crew-off"), fresh = live && !crew.hide && at && now - at.t < 30e3;
  if (off === "hide" && !pub && crew.g?.members.find(m => m.me)?.state === "hide") set("crew-off", null);
  busy = true; next = now + (live ? HOW : 20e3);
  try {
    if (mine?.top && !mine.sent) {
      const x = mine;
      try { const r = await call<R>("POST", "group/top", { code: x.code, alto: x.alto, ...x.top }); x.sent = true; if (mine === x) saveMine(); take(r); }
      catch (e) { if (!(e instanceof ApiError) || (e.status !== 400 && e.status !== 404)) throw e; x.sent = true; if (mine === x) saveMine(); }
    }
    const sent = get("crew-off"), r = sent ? await call<R>("POST", "group/pos", { off: sent }) : fresh ? await call<R>("POST", "group/pos", { lat: at.lat, lon: at.lon }) : await call<R>("GET", "group");
    if (sent && get("crew-off") === sent) set("crew-off", null);
    pub = !!fresh && !sent;
    return take(r) ? "El grupo terminó" : null;
  } catch (e) { next = now + (e instanceof ApiError && e.status === 401 ? 300e3 : live ? 15e3 : 30e3); return null; }
  finally { busy = false; }
}
/** Otro celular de la misma cuenta pudo unirse: se confirma al abrir. */
export async function loadCrew() { try { await one(async () => { take(await call<R>("GET", "group")); }); } catch { /* sin señal */ } }
export function wipeCrew() { crew.g = null; crew.hill = null; mine = null; crew.top = 0; for (const k of ["crew", "crew-hill", "crew-race", "crew-off", "crew-hide", "crew-join"]) set(k, null); crew.hide = false; crew.invite = null; }

// ---------- Invitación ----------
export const link = (code: string) => `${location.origin}/#g=${code}`;
/** El código llega después del #, así que no viaja al servidor ni a otras páginas. Se guarda por si la persona aún debe registrarse. */
export function readInvite() {
  const q = new URLSearchParams(location.search).get("g"), h = /^#g=/.test(location.hash), c = h ? readCode(location.hash) : q ? readCode(q) : null;
  if (h || q) history.replaceState(null, "", location.pathname);
  if (c) set("crew-join", `${c} ${Date.now()}`);
  const [code, t] = (get("crew-join") ?? "").split(" ");
  if (code && Date.now() - Number(t) < 864e5) crew.invite = code; else dropInvite();
}
export function dropInvite() { crew.invite = null; set("crew-join", null); }
readInvite(); addEventListener("hashchange", readInvite);
addEventListener("online", () => { next = 0; }); // Lo que quedó pendiente sale apenas vuelva la señal.
