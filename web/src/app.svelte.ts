/** Estado de la aplicación: sesión, grabación, sensores y sincronización. */
import { show } from "./flash.svelte";
import { call, ApiError } from "./api";
import { DEFAULTS, FIELDS, MAX_SCREENS, POWER_SCREEN, withBattery, type Now, type Screen } from "./fields"; import { battery, hasBattery, startBattery } from "./battery";
import { Sensors, type Key, type Slot } from "./ble";
import * as db from "./db"; import { memo, rival, tick, tmAt, type Memo, type Rival } from "./coach"; import { speak, voice } from "./voice.svelte"; import type { Part } from "./bike"; import { endBack, goBack, loadPaths, nav, track as trackPath, wipePaths } from "./paths.svelte";
import { raceFix, raceNews, crew, hist, mark, crewDone, crewTick, loadCrew, wipeCrew } from "./crew.svelte"; import { mateGap, splits } from "./crew";
import { haversine as hav, lap, newLive, step, toRide, type Live, type Point, type Pos, type Reading, type Ride } from "./engine"; import { ASK, bridge, extra, fork, type Away } from "./away";

export type User = { id: number; email: string; name: string; city: string; ftp: number; wheel_mm: number; weight_kg: number | null; max_hr?: number | null; bike?: Part[]; screens: Screen[]; heart: boolean; ads: boolean; staff: boolean; policy_ok?: boolean; terms_ok?: boolean; country?: string; map_url?: string; map_credit?: string };
function mapPref() { try { return localStorage.getItem("map") !== "0"; } catch { return true; } }
export function setMap(on: boolean) { app.map = on; try { localStorage.setItem("map", on ? "1" : "0"); } catch { /* */ } }
type Row = Omit<Ride, "points"> & { synced: boolean; rejected?: string };
const cached = (): User | null => { try { return JSON.parse(localStorage.getItem("user") ?? "null"); } catch { return null; } };

export const app = $state({
  user: cached() as User | null, expired: false, view: "ride" as "ride" | "history" | "account", openRide: null as string | null, editing: false, bike: false, rival: null as Rival | null, hereT: 0,
  live: null as Live | null, pocket: false, away: null as Away | null, now: { t: Date.now(), speed: null, wheel: false, power: null, p3: null, p10: null, p30: null, cad: null, hr: null, acc: null, ele: null } as Now,
  sensors: {} as Partial<Record<Slot, { name: string; ok: boolean }>>, gpsError: "", track: [] as [number, number][], here: null as [number, number] | null, map: mapPref(), canInstall: false, dimRisk: false,
  rides: [] as Row[], msg: "", dark: null as boolean | null,
});
// Chrome en Android avisa cuando se puede agregar el ícono con un botón.
let prompt: any = null;
/** Ya se instaló en este celular. En Android el ícono y Chrome comparten este dato. */
export const installed = $state({ yes: (() => { try { return localStorage.getItem("installed") === "1"; } catch { return false; } })() });
function setInstalled(v: boolean) { installed.yes = v; try { v ? localStorage.setItem("installed", "1") : localStorage.removeItem("installed"); } catch { /* */ } }
addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; app.canInstall = true; setInstalled(false); }); // Si Chrome la ofrece, es que no está instalada.
/** Abierta desde el ícono, o recién agregada: se le cuenta al servidor una vez por apertura. */
export const fromIcon = matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
let tellIcon = fromIcon;
if (fromIcon) setInstalled(true);
async function reportIcon() { if (!tellIcon) return; tellIcon = false; try { await call("POST", "me/icon"); } catch { tellIcon = true; } }
addEventListener("appinstalled", () => { prompt = null; app.canInstall = false; setInstalled(true); tellIcon = true; if (app.user) void reportIcon(); });
export async function install(): Promise<string> {
  const p = prompt; if (!p) return "none";
  prompt = null; app.canInstall = false;
  try { await p.prompt(); return (await p.userChoice).outcome; } catch { return "none"; }
}
let msgT: ReturnType<typeof setTimeout>;
export function say(t: string) { app.msg = t; clearTimeout(msgT); msgT = setTimeout(() => (app.msg = ""), 5000); }
export function setUser(u: User | null) {
  app.user = u; app.expired = false;
  try { u ? localStorage.setItem("user", JSON.stringify(u)) : localStorage.removeItem("user"); } catch { /* sin almacenamiento */ }
}

// ---------- Pantallas ----------
const dirty = () => { try { return localStorage.getItem("screens-dirty") === "1"; } catch { return false; } };
const setDirty = (v: boolean) => { try { v ? localStorage.setItem("screens-dirty", "1") : localStorage.removeItem("screens-dirty"); } catch { /* */ } };
export const START = hasBattery ? DEFAULTS : DEFAULTS.map(s => ({ ...s, fields: s.fields.filter(f => f !== "bat") })); // Donde no se puede leer la batería no queda una casilla vacía.
export const screens = () => (app.user?.screens?.length ? app.user.screens : START);
/** Una sola vez por celular: suma la batería a la pantalla OATech de fábrica. Si después la quitan, no vuelve. */
function addBattery() {
  if (!hasBattery || !app.user?.screens?.length) return;
  try { if (localStorage.getItem("bat")) return; localStorage.setItem("bat", "1"); } catch { return; }
  const s = withBattery($state.snapshot(app.user.screens) as Screen[]); if (s) saveScreens(s);
}
/** Al conectar la banda, la FC aparece sola en la primera pantalla si no está en ninguna. */
export function showHeart() {
  const s = $state.snapshot(screens()) as Screen[];
  if (s.some(x => x.fields.some(f => f === "hr" || f === "hr_g")) || s[0].fields.length >= 10) return;
  s[0].fields.push("hr"); saveScreens(s); say(`Agregamos la FC a la pantalla ${s[0].name}`);
}
/** Al conectar el potenciómetro aparece la pantalla Potencia, si ninguna muestra vatios. */
export function showPower() {
  const s = $state.snapshot(screens()) as Screen[];
  if (s.length >= MAX_SCREENS || s.some(x => x.fields.some(f => FIELDS[f]?.needs === "power"))) return;
  s.push(JSON.parse(JSON.stringify(POWER_SCREEN))); saveScreens(s); say("Agregamos la pantalla Potencia");
}
/** Se guarda primero en el celular; sube a la cuenta cuando haya datos. */
export function saveScreens(s: Screen[]) { if (!app.user) return; setDirty(true); setUser({ ...app.user, screens: s }); void sync(); }

// ---------- Lecturas ----------
const last: Record<string, { v: any; t: number }> = {};
const put = (k: string, v: any) => { last[k] = { v, t: Date.now() }; };
const get = (k: string, age = 3500) => (last[k] && Date.now() - last[k].t < age ? last[k].v : null);
export const sensors = new Sensors((k: Key, v) => put(k, v), () => app.user?.wheel_mm ?? 2105, (s, name, ok) => { if (name) app.sensors[s] = { name, ok }; else delete app.sensors[s]; });

let watch: number | null = null, prevFix: Pos | null = null;
export function startGps() {
  if (watch != null) return;
  if (!navigator.geolocation) { app.gpsError = "Este navegador no tiene GPS"; return; }
  watch = navigator.geolocation.watchPosition(p => {
    app.gpsError = "";
    const c = p.coords;
    put("acc", c.accuracy);
    if (c.accuracy > 35) return;
    const pos: Pos = { lat: c.latitude, lon: c.longitude, ele: c.altitude, t: Date.now() };
    let v = c.speed;
    if (v == null || Number.isNaN(v)) {
      const dt = prevFix ? (pos.t - prevFix.t) / 1000 : 0;
      v = prevFix && dt > .5 && dt < 6 ? hav(prevFix, pos) / dt : 0;
    }
    if (app.live?.recording) { // La hora del satélite es igual para todos; la del celular puede estar corrida.
      const t = Math.abs((p.timestamp ?? 0) - pos.t) < 600e3 ? p.timestamp : pos.t, m = raceFix(pos.lat, pos.lon, t); if (m) announce(m);
    }
    prevFix = pos; app.here = [pos.lat, pos.lon]; app.hereT = pos.t; put("gps", v > .8 ? v : 0); put("pos", pos);
  }, e => {
    app.gpsError = e.code === 1 ? "Activa el permiso de ubicación para medir velocidad y recorrido" : "Buscando señal GPS";
    if (e.code === 1) { navigator.geolocation.clearWatch(watch!); watch = null; }
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}

// ---------- Grabación ----------
let pending: Point[] = [], lock: any = null, win: number[] = [], saving = false, sinceSave = 0;
async function persist() {
  if (!app.live || saving) return;
  saving = true; sinceSave = 0;
  const pts = pending; pending = [];
  try { await db.saveActive($state.snapshot(app.live) as Live, pts); }
  catch { pending = pts.concat(pending); say("El celular no está dejando guardar. Revisa el espacio libre."); }
  saving = false;
}
async function awake() {
  try { if (app.live?.recording && "wakeLock" in navigator && (!lock || lock.released)) lock = await navigator.wakeLock.request("screen"); }
  catch { app.dimRisk = true; return; }
  if (app.live?.recording) app.dimRisk = !("wakeLock" in navigator);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { awake(); sync(); } else persist(); });
addEventListener("pagehide", () => void persist());
addEventListener("online", () => void sync());
// Mientras quede una salida sin subir, se reintenta cada minuto.
setInterval(() => { if (!app.live && navigator.onLine && app.rides.some(r => !r.synced && !r.rejected)) void sync(); }, 60000);

setInterval(() => {
  const power = get("power"), pos: Pos | null = get("pos", 4500);
  win = power == null ? [] : [...win, power].slice(-30);
  const over = (n: number) => { const w = win.slice(-n); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null; }, wheel = get("wheel");
  app.now = { t: Date.now(), speed: wheel ?? get("gps", 4500), wheel: wheel != null, power, p3: over(3), p10: over(10), p30: over(30),
    cad: get("cadCsc") ?? get("cadPower"), hr: app.user?.heart ? get("hr") : null, acc: get("acc", 8000), ele: pos?.ele ?? null, bat: battery(Date.now(), app.live?.id ?? null) };
  lowBattery();
  void group();
  const L = app.live;
  if (L) trackPath(pos, app.now.speed);
  const P = nav.path;
  if (L?.recording && P?.tm && nav.pos && !nav.pos.off && L.ghost?.id !== P.id) L.ghost = { id: P.id, base: L.moving - tmAt(P, nav.pos.d) }; // El reloj arranca al tomar la ruta.
  app.rival = L && P?.tm && L.ghost?.id === P.id ? rival(P, nav.pos, L.moving, L.ghost.base) : null;
  if (L) shadow(L, { speed: app.now.speed, power, cad: app.now.cad, hr: app.now.hr, pos }); else drop();
  if (!L?.recording) return;
  const pt = step(L, { speed: app.now.speed, power, cad: app.now.cad, hr: app.now.hr, pos }, Date.now(), app.user?.ftp ?? 200);
  if (pt) { pending.push(pt); if (pos && pt[1] != null) app.track.push([pt[1], pt[2]!]); }
  if (!mem || memFor !== L.id) { mem = memo(L); memFor = L.id; }
  for (const t of tick(mem, L, { hr: app.now.hr }, voice.p, nav.path, nav.pos, app.rival)) if (voice.p.show || (voice.p.on && !voice.mute)) announce(t);
  if (++sinceSave >= 5) void persist();
}, 1000);

// ---------- Lo rodado sin grabar ----------
// Segunda cuenta que sigue en pausa o tras un cierre largo. Vive en memoria: si la app se cierra, queda la última posición (L.last).
let S: Live | null = null, off: Point[] = [], cutAt = 0, told = 0;
function drop() { S = null; off = []; told = 0; app.away = null; }
function shadow(L: Live, r: Reading) {
  if (S && S.id !== L.id) drop();
  if (!S && L.last && r.pos && r.pos.t > L.last.t) {
    S = fork(L); S.lastT = null; S.fix = null; bridge(S, L.last, r.pos); off = []; cutAt = app.track.length;
    if (L.recording) { L.last = null; if (!extra(L, S)) { drop(); return; } }
  }
  if (!S) return;
  const pt = step(S, r, Date.now(), app.user?.ftp ?? 200);
  if (!L.recording && pt && off.length < 40000) off.push(pt);
  app.away = extra(L, S);
  if (!L.recording && app.away && app.away.m >= (told * 3 || ASK)) { told = app.away.m; speak("Estás en pausa y te estás moviendo. Toca Seguir para grabar."); try { navigator.vibrate?.([400, 150, 400, 150, 400]); } catch { /* */ } }
}
/** Suma o descarta lo rodado sin grabar. */
export function takeAway(yes: boolean) {
  const L = app.live; if (!L || !S) return;
  if (yes) {
    app.live = { ...S, recording: L.recording, last: L.recording ? null : S.fix?.pos ?? null, lastT: L.recording ? S.lastT : null, fix: L.recording ? S.fix : null };
    pending.push(...off); app.track.splice(cutAt, 0, ...off.filter(p => p[1] != null).map(p => [p[1]!, p[2]!] as [number, number]));
    if (!L.recording) { off = []; cutAt = app.track.length; S = fork(app.live); S.fix = null; told = 0; app.away = null; void persist(); return; }
  } else if (!L.recording) { S = fork(L); S.fix = null; off = []; told = 0; app.away = null; L.last = app.here ? { lat: app.here[0], lon: app.here[1], ele: null, t: Date.now() } : null; void persist(); return; }
  drop(); void persist();
}

/** Avisa una vez al 20 % y otra al 10 %, para alcanzar a guardar la salida. */
let warned = 1;
function lowBattery() {
  const b = app.now.bat; if (!b) return;
  if (b.charging || b.level > .22) { warned = 1; return; }
  const k = b.level <= .1 ? .1 : b.level <= .2 ? .2 : 1;
  if (k >= warned || !app.live?.recording) return;
  warned = k; announce(`Batería al ${Math.round(b.level * 100)} por ciento. ${k === .1 ? "Guarda tu salida pronto." : "Baja el brillo para que alcance."}`);
}
let near = new Map<number, boolean>(), nearFor = "", heard = 0;
/** Comparte mi posición si estoy grabando y avisa si alguien se separa. */
async function group() {
  if (!app.user) return;
  if (app.here && crew.g) mark(app.here[0], app.here[1], app.hereT);
  const m = await crewTick(!!app.live, app.here ? { lat: app.here[0], lon: app.here[1], t: app.hereT } : null, app.view === "ride");
  if (m) say(m);
  if (app.live) for (const t of raceNews()) announce(t);
  const g = crew.g, me = app.here;
  if (!g || !me || !app.live?.recording || crew.ok === heard) return;
  heard = crew.ok; const key = g.code + app.live.id; if (key !== nearFor) { near = new Map(); nearFor = key; }
  const d = nav.pos && !nav.pos.off ? nav.pos.d : null;
  for (const t of splits(near, g.members.filter(x => !x.me && x.lat != null && (x.ago ?? 0) < 120).map(x => ({ mate: x, gap: mateGap(x, crew.ok, me, hist, app.track, nav.path, d) })))) announce(t);
}
let mem: Memo | null = null, memFor = "";
export const newRoute = () => { mem = null; }; // Una ruta nueva reinicia lo ya avisado.
/** Muestra el aviso en grande durante la salida y, si la persona activó la voz, lo dice. */
export function announce(t: string) { if (voice.p.show && app.live) show(t); else say(t); speak(t); }
/** Traza el regreso por donde vino. */
export async function back() {
  if (!app.live) return;
  await persist();
  await goBack(await db.loadPoints(), app.live.uid); newRoute(); announce("Te guío al punto de inicio por donde viniste.");
}
export async function saveBike(bike: Part[]) { setUser((await call<{ user: User }>("PATCH", "me", { bike })).user); }

export function toggle() {
  if (!app.user) return;
  if (!app.live) { app.live = newLive(crypto.randomUUID(), app.user.id, Date.now()); app.track = []; voice.mute = false; speak("Buena rodada."); }
  else {
    const L = app.live, on = !L.recording;
    if (!on) { drop(); L.last = L.fix?.pos ?? null; S = fork(L); cutAt = app.track.length; }
    else { L.last = null; if (S && !extra(L, S)) drop(); }
    L.recording = on; L.lastT = null; L.fix = null;
  }
  startGps(); void persist();
  if (app.live.recording) void awake(); else lock?.release?.();
}
/** Bloquea los toques para llevar el celular en el jersey. Si estaba en pausa, sigue grabando. */
export function setPocket(on: boolean) {
  if (on && !app.live) return;
  if (on && !app.live!.recording) toggle();
  app.pocket = on; try { on ? sessionStorage.setItem("pocket", app.live!.id) : sessionStorage.removeItem("pocket"); } catch { /* */ }
}
export function markLap() { if (app.live) { if (S) lap(S); const x = lap(app.live); say(`Vuelta ${app.live.laps.length}: ${(x.m / 1000).toFixed(2).replace(".", ",")} km`); void persist(); } }
export async function finish(name = "") {
  const L = app.live;
  if (!L) return;
  L.recording = false; lock?.release?.();
  while (saving) await new Promise(r => setTimeout(r, 30));
  await persist();
  if (pending.length) return; // No se pudo escribir: la salida sigue abierta.
  // Nunca se descarta sola: si no sirve, la persona la borra desde el resumen.
  const ride = toRide($state.snapshot(L) as Live, (await db.loadPoints()).sort((a, b) => a[0] - b[0]));
  ride.name = name.trim().slice(0, 80) || ride.name;
  await db.finishActive({ ...ride, uid: L.uid, synced: 0 }); crewDone();
  app.live = null; app.track = []; app.view = "history"; app.openRide = ride.client_id;
  await endBack().catch(() => {});
  await refresh(); void sync();
}

/** Borra la salida en curso sin guardarla. La pantalla pide confirmación antes. */
export async function discard() {
  if (!app.live) return;
  app.live.recording = false; lock?.release?.();
  while (saving) await new Promise(r => setTimeout(r, 30));
  pending = []; await db.clearActive(); crewDone(); app.live = null; app.track = []; app.view = "ride"; await endBack().catch(() => {}); say("Salida descartada");
}

// ---------- Sincronización ----------
export async function refresh() {
  if (!app.user) return;
  const local = await db.allRides(app.user.id), byId = new Map(app.rides.map(r => [r.client_id, r]));
  for (const { points: _p, uid: _u, ...r } of local) byId.set(r.client_id, { ...r, synced: !!r.synced });
  app.rides = [...byId.values()].sort((a, b) => b.started_at - a.started_at);
}
let syncing = false;
export async function sync() {
  if (syncing || !app.user) return;
  syncing = true;
  try {
    const { user } = await call<{ user: User | null }>("GET", "me");
    if (!user) { app.expired = true; return; }
    if (user.id !== app.user.id) return;
    void reportIcon(); if (!app.live) void loadCrew();
    let fresh = user;
    try { while (dirty()) { // Si la persona siguió editando mientras subía, se vuelve a subir lo último.
      const mine = JSON.stringify(app.user.screens);
      fresh = (await call<{ user: User }>("PATCH", "me", { screens: app.user.screens })).user;
      if (JSON.stringify(app.user.screens) === mine) setDirty(false);
    } } catch (e) { // Un problema con las pantallas no debe frenar la subida de las salidas.
      if (!(e instanceof ApiError) || e.status !== 400) throw e;
      setDirty(false); fresh = user;
    }
    setUser(fresh);
    for (const r of await db.allRides(user.id)) {
      if (r.synced || r.rejected) continue;
      const { uid: _u, synced: _s, ...body } = r;
      try { await call("POST", "rides", body, 60000); await db.putRide({ ...r, synced: 1 }); }
      catch (e) { // Un rechazo definitivo no debe frenar las demás salidas; queda guardada en el celular.
        if (e instanceof ApiError && (e.status === 400 || e.status === 413)) await db.putRide({ ...r, rejected: e.message });
        else throw e;
      }
    }
    const { rides } = await call<{ rides: Ride[] }>("GET", "rides"), ids = new Set(rides.map(r => r.client_id));
    // Lo que se borró desde otro celular también se borra aquí.
    if (rides.length < 500) for (const r of await db.allRides(user.id)) if (r.synced && !ids.has(r.client_id)) await db.delRide(r.client_id);
    app.rides = rides.map(r => ({ ...r, synced: true }));
    await refresh();
  } catch (e) { if (e instanceof ApiError && e.status === 401) app.expired = true; }
  finally { syncing = false; }
}
export async function loadRide(id: string): Promise<Ride> {
  const r = await db.getRide(id);
  if (r?.points) return r;
  const { ride } = await call<{ ride: Ride }>("GET", "rides/" + id);
  await db.putRide({ ...ride, uid: app.user!.id, synced: 1 });
  return ride;
}
/** Cambia el nombre. Si ya está en la cuenta necesita internet; si no, sube con el nombre nuevo. */
export async function renameRide(id: string, name: string) {
  name = name.trim().slice(0, 80);
  if (!name) throw new Error("Escribe un nombre");
  while (syncing) await new Promise(r => setTimeout(r, 100)); // Que una subida en curso no lo pise.
  const r = await db.getRide(id);
  if (!r || r.synced) await call("PATCH", "rides/" + id, { name });
  if (r) await db.putRide({ ...r, name });
  app.rides = app.rides.map(x => (x.client_id === id ? { ...x, name } : x));
  void sync();
}
export async function removeRide(id: string) {
  const r = await db.getRide(id);
  if (!r || r.synced) await call("DELETE", "rides/" + id);
  await db.delRide(id);
  app.rides = app.rides.filter(x => x.client_id !== id); app.openRide = null;
}
export async function wipeLocal() {
  if (app.user) for (const r of await db.allRides(app.user.id)) await db.delRide(r.client_id);
  await wipePaths().catch(() => {}); wipeCrew();
  await db.clearActive(); app.live = null; app.rides = []; app.openRide = null; app.view = "ride"; setDirty(false); setUser(null);
}
/** Quita el pulso guardado en este celular cuando se retira el permiso. */
export async function dropHeart() {
  for (const r of await db.allRides(app.user!.id)) { r.points = r.points?.map(p => { p[6] = null; return p; }); delete r.summary.avg_hr; await db.putRide(r); }
  app.rides = app.rides.map(r => ({ ...r, summary: { ...r.summary, avg_hr: undefined } }));
}

export async function boot() {
  startBattery(); addBattery();
  try {
    const L = await db.loadActive();
    if (L && L.uid === app.user?.id) {
      const wasOn = L.recording;
      L.recording = false; app.live = L;
      app.track = (await db.loadPoints()).filter(p => p[1] != null).map(p => [p[1]!, p[2]!]);
      if (wasOn && L.lastT && Date.now() - L.lastT < 1800e3) { app.live.recording = true; startGps(); void awake(); say("Seguimos grabando. Si usas sensores, conéctalos de nuevo en la última pantalla"); }
      else { app.live.last = L.fix?.pos ?? L.last ?? null; startGps(); say("Tienes una salida en pausa"); } // Con la posición de ahora se sabe si rodó mientras estuvo cerrada.
      try { if (app.live.recording && sessionStorage.getItem("pocket") === L.id) app.pocket = true; } catch { /* */ } // Si la página se recargó dentro del jersey, sigue bloqueada.
    }
  } catch { say("Este navegador no deja guardar datos. Sal del modo incógnito."); }
  if (app.user) void sensors.auto(s => s !== "hr" || !!app.user?.heart).catch(() => {});
  if (app.user) { await loadPaths(app.user.id).catch(() => {}); await refresh().catch(() => {}); void sync(); } else call("GET", "me").then(d => { if (d.user) { setUser(d.user); void loadPaths(d.user.id).catch(() => {}); void sync(); } }).catch(() => {});
}
let sent = 0;
const report = (m: unknown) => { if (app.user && sent++ < 5) call("POST", "client-error", { message: String(m) }).catch(() => {}); };
addEventListener("error", e => report(e.message));
addEventListener("unhandledrejection", e => report(e.reason));
