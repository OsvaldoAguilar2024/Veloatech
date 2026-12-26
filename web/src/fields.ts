/** Catálogo de datos que el ciclista puede poner en sus pantallas. */
import { grade, mean, normalized, zoneOf, type Live } from "./engine";
import { hms, nf } from "./format";
import type { Rival } from "./coach"; import type { Bat } from "./battery";
import { gradeAt, type Climb, type Follow, type Path } from "./path";

export type Screen = { name: string; fields: string[] };
export type Now = { t: number; speed: number | null; wheel: boolean; power: number | null; p3: number | null; p10: number | null; p30: number | null; cad: number | null; hr: number | null; acc: number | null; ele: number | null; bat?: Bat | null };
export type Ctx = { L: Live; n: Now; ftp: number; kg: number | null; maxHr?: number | null; r?: { path: Path; pos: Follow | null; climb: Climb | null; v: number; rival?: Rival | null } | null };
type Needs = "" | "power" | "cad" | "hr";
export type Field = { label: string; unit: string; group: string; needs: Needs; get: (c: Ctx) => string; wide?: boolean; h?: number; hint?: string };

const kmh = (v: number | null) => nf(v == null ? null : v * 3.6, 1);
const per = (a: number, b: number) => (b > 0 ? a / b : null);
const F = (label: string, unit: string, group: string, needs: Needs, get: Field["get"], hint?: string): Field => ({ label, unit, group, needs, get, hint });
const V = "Velocidad y distancia", T = "Tiempo", P = "Potencia", C = "Cadencia y frecuencia cardiaca (FC)", A = "Altitud", G = "Gráficos", R = "Ruta y subidas", B = "Celular";
const intensity = (c: Ctx) => { const x = normalized(c.L); return x == null ? null : x / c.ftp; };

const on = (c: Ctx) => !!c.r?.pos && !c.r.pos.off && !!c.r.path.e;
const top = (c: Ctx) => (on(c) && c.r!.climb ? c.r!.climb.b - Math.max(c.r!.pos!.d, c.r!.climb.a) : null);
const toRise = (c: Ctx) => { const t = top(c); return t == null ? null : Math.max(0, c.r!.climb!.gain - (at(c.r!.path, Math.max(c.r!.pos!.d, c.r!.climb!.a)) - at(c.r!.path, c.r!.climb!.a))); };
const at = (p: Path, d: number) => { const e = p.e!, x = Math.min(e.length - 1, Math.max(0, d / p.step)), i = Math.min(Math.floor(x), e.length - 2); return e[i] + (e[i + 1] - e[i]) * (x - i); };
const km1 = (m: number | null) => nf(m == null ? null : m / 1000, 1);

export const FIELDS: Record<string, Field> = {
  speed: F("Velocidad", "km/h", V, "", c => kmh(c.n.speed), "Del sensor de rueda. Si no hay, del GPS"),
  speed_avg: F("Vel. promedio", "km/h", V, "", c => kmh(per(c.L.dist, c.L.moving))),
  speed_max: F("Vel. máxima", "km/h", V, "", c => kmh(c.L.maxS)),
  speed_lap: F("Vel. vuelta", "km/h", V, "", c => kmh(per(c.L.dist - c.L.lapD, c.L.moving - c.L.lapT))),
  dist: F("Distancia", "km", V, "", c => nf(c.L.dist / 1000, 2)),
  dist_lap: F("Dist. vuelta", "km", V, "", c => nf((c.L.dist - c.L.lapD) / 1000, 2)),
  time: F("Tiempo", "", T, "", c => hms(c.L.moving), "Solo en movimiento"),
  elapsed: F("Tiempo total", "", T, "", c => hms((c.n.t - c.L.start) / 1000), "Con paradas"),
  time_lap: F("Tiempo vuelta", "", T, "", c => hms(c.L.moving - c.L.lapT)),
  last_lap: F("Última vuelta", "", T, "", c => (c.L.laps.length ? hms(c.L.laps[c.L.laps.length - 1].s) : "--")),
  laps: F("Vuelta n.º", "", T, "", c => String(c.L.laps.length + 1)),
  clock: F("Hora", "", T, "", c => new Date(c.n.t).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false })),
  bat: { ...F("Batería", "%", B, "", c => nf(c.n.bat ? c.n.bat.level * 100 : null), "Barra de colores: verde, amarilla desde 40 % y roja desde 20 %. Se ve en Chrome de Android"), wide: true, h: .6 },
  bat_left: F("Batería para", "h", B, "", c => { const s = c.n.bat?.left; if (s == null) return "--"; const m = Math.round(s / 300) * 5; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; }, "Horas que alcanza con el gasto de esta salida. Aparece tras unos 10 minutos"),
  power: F("Potencia", "W", P, "power", c => nf(c.n.power)),
  p3: F("Potencia 3 s", "W", P, "power", c => nf(c.n.p3), "Promedio de 3 segundos"),
  p10: F("Potencia 10 s", "W", P, "power", c => nf(c.n.p10), "Promedio de 10 segundos"),
  p30: F("Potencia 30 s", "W", P, "power", c => nf(c.n.p30), "Promedio de 30 segundos"),
  p_avg: F("Pot. promedio", "W", P, "power", c => nf(mean(c.L.p))),
  p_lap: F("Pot. vuelta", "W", P, "power", c => nf(mean(c.L.lapP))),
  p_max: F("Pot. máxima", "W", P, "power", c => nf(c.L.p.n ? c.L.maxP : null)),
  np: F("Normalizada", "W", P, "power", c => nf(normalized(c.L)), "Refleja mejor el esfuerzo con cambios de ritmo"),
  pct_ftp: F("% del FTP", "%", P, "power", c => nf(c.n.p3 == null ? null : c.n.p3 / c.ftp * 100), "Usa el FTP de tu cuenta"),
  zone: F("Zona", "", P, "power", c => (c.n.p3 == null ? "--" : "Z" + (zoneOf(c.n.p3, c.ftp) + 1)), "Usa el FTP de tu cuenta"),
  wkg: F("Vatios por kilo", "W/kg", P, "power", c => nf(c.n.p3 == null || !c.kg ? null : c.n.p3 / c.kg, 1), "Escribe tu peso en Cuenta"),
  if: F("Intensidad", "IF", P, "power", c => nf(intensity(c), 2), "Normalizada dividida por tu FTP"),
  load: F("Carga", "puntos", P, "power", c => { const i = intensity(c); return nf(i == null ? null : i * i * c.L.p.n / 36); }, "100 puntos equivalen a 1 hora a tu FTP"),
  kj: F("Trabajo", "kJ", P, "power", c => nf(c.L.p.n ? c.L.kj : null)),
  cad: F("Cadencia", "rpm", C, "cad", c => nf(c.n.cad), "Del sensor de cadencia o del potenciómetro"),
  cad_avg: F("Cad. promedio", "rpm", C, "cad", c => nf(mean(c.L.c))),
  hr: F("Frec. cardiaca", "ppm", C, "hr", c => nf(c.n.hr)),
  hr_avg: F("FC promedio", "ppm", C, "hr", c => nf(mean(c.L.h))),
  hr_max: F("FC máxima", "ppm", C, "hr", c => nf(c.L.h.n ? c.L.maxH : null)),
  ele: F("Altitud", "m", A, "", c => nf(c.n.ele), "Del GPS"),
  asc: F("Ascenso", "m", A, "", c => nf(c.L.asc)),
  grade: F("Pendiente", "%", A, "", c => nf(on(c) ? gradeAt(c.r!.path, c.r!.pos!.d) : grade(c.L), 1), "De la ruta cargada. Sin ruta es aproximada, con el GPS"),
  speed_g: { ...F("Tacómetro de velocidad", "km/h", G, "", c => kmh(c.n.speed), "Verde si vas sobre tu promedio, naranja si vas por debajo. La marca es tu promedio"), wide: true, h: 2.1 },
  asc_g: { ...F("Montaña del ascenso", "m", G, "", c => nf(c.L.asc), "Altimetría recorrida, o la de toda la ruta si cargaste una"), wide: true, h: 1.1 },
  hr_g: { ...F("Zonas de FC", "ppm", G, "hr", c => nf(c.n.hr), "Escribe tu FC máxima en Cuenta para ver los colores"), h: 1.5 },
  cad_g: { ...F("Cadencia por colores", "rpm", G, "cad", c => nf(c.n.cad), "Verde entre 75 y 100"), h: 1.5 },
  climb: { ...F("Subida", "", R, "", () => "", "Perfil de la subida con tu posición. Necesita una ruta cargada"), wide: true, h: 2.4 },
  climb_left: F("Falta para la cima", "km", R, "", c => km1(top(c)), "Necesita una ruta cargada"),
  climb_up: F("Falta subir", "m", R, "", c => nf(toRise(c)), "Necesita una ruta cargada"),
  climb_eta: F("Cima en", "", R, "", c => { const t = top(c); return t == null || c.r!.v < .8 ? "--" : hms(t / c.r!.v); }, "Tiempo estimado con tu ritmo reciente. Necesita una ruta cargada"),
  path_left: F("Falta de ruta", "km", R, "", c => km1(c.r?.pos && !c.r.pos.off ? c.r.path.total - c.r.pos.d : null), "Necesita una ruta cargada"),
  rival: F("Vs. tu salida", "", R, "", c => { const x = c.r?.rival; return x ? (x.diff >= 0 ? "+" : "-") + hms(Math.abs(x.diff)) : "--"; }, "Con + vas adelante. Se activa con «Correr contra esta salida»"),
  rival_g: { ...F("Contra ti mismo", "", G, "", () => "", "Tú y tu salida anterior en la misma ruta. Se activa desde Salidas"), wide: true, h: 1.9 },
  crew: { ...F("Mapa del grupo", "", G, "", () => "", "Tú y tus compañeros en el mapa. Necesita un grupo"), wide: true, h: 3 },
  crew_l: { ...F("Lista del grupo", "", G, "", () => "", "A qué distancia va cada quien. Necesita un grupo"), wide: true, h: 1.7 },
  podium: { ...F("Podio del alto", "", G, "", () => "", "Quién llegó primero a la cima. Necesita un grupo que compita"), wide: true, h: 3 },
  trace: { ...F("Mapa", "", G, "", () => "", "Mapa de calles y recorrido"), wide: true },
  zones: { ...F("Tiempo en zonas", "", G, "power", () => ""), wide: true },
};
export const GROUPS = [G, V, T, P, C, A, R, B];
/** El mismo dato como gráfico o como número. */
export const TWIN: Record<string, string> = { speed: "speed_g", speed_g: "speed", asc: "asc_g", asc_g: "asc", hr: "hr_g", rival: "rival_g", rival_g: "rival", hr_g: "hr", cad: "cad_g", cad_g: "cad" };
export const NEEDS: Record<Needs, string> = { "": "", power: "Necesita potenciómetro", cad: "Necesita sensor de cadencia o potenciómetro", hr: "Necesita banda de frecuencia cardiaca y tu permiso" };
export const MAX_FIELDS = 10, MAX_SCREENS = 10;
export const DEFAULTS: Screen[] = [
  { name: "OATech", fields: ["speed_g", "dist", "time", "asc_g", "speed_avg", "clock", "bat"] }, // Todo sale del GPS: sin sensores no queda ninguna casilla vacía.
  { name: "Sensores", fields: ["speed_g", "hr_g", "cad_g", "dist", "asc"] },
  { name: "Mapa", fields: ["trace", "dist", "ele"] },
];
/** Aparece sola al empezar una subida de la ruta cargada. */
export const climbScreen = (heart: boolean): Screen => ({ name: "Subida", fields: ["climb", "climb_left", "climb_up", "grade", "speed", "climb_eta", heart ? "hr" : "dist"] });
/** Aparece sola cuando la ruta es una salida anterior. */
export const RIVAL_SCREEN: Screen = { name: "Contra ti", fields: ["rival_g", "speed", "speed_avg", "path_left", "time"] };
/** Aparece sola mientras estés en un grupo. */
export const CREW_SCREEN: Screen = { name: "Grupo", fields: ["crew", "crew_l"] };
/** Aparece sola si el grupo compite en un alto. */
export const PODIUM_SCREEN: Screen = { name: "Podio", fields: ["podium"] };
/** Aparece sola al volver al inicio, si ninguna pantalla tiene mapa. */
export const BACK_SCREEN: Screen = { name: "Regreso", fields: ["trace", "path_left", "dist"] };
/** Aparece sola cuando se conecta un potenciómetro. */
export const POWER_SCREEN: Screen = { name: "Potencia", fields: ["p3", "p_avg", "np", "zone", "kj", "zones"] };

/** Suma la batería a la pantalla OATech de fábrica, aunque se le haya agregado la FC. No toca las personalizadas. null si no aplica. */
export function withBattery(s: Screen[]): Screen[] | null {
  const old = DEFAULTS[0].fields.filter(f => f !== "bat").join();
  const i = s.findIndex(x => x.name === "OATech" && x.fields.filter(f => f !== "hr").join() === old);
  return i < 0 ? null : s.map((x, k) => (k === i ? { ...x, fields: [...DEFAULTS[0].fields, ...x.fields.filter(f => f === "hr")] } : x));
}
/** ¿Le faltan las pantallas con gráficos? Solo pasa si las personalizó antes de que existieran. */
export const lacksNew = (s: Screen[]) => s.length > 0 && !s.some(x => x.fields.some(f => f.endsWith("_g")));
/** Suma OATech y Sensores al comienzo sin borrar nada. null si no caben. */
export function withNew(s: Screen[]): Screen[] | null {
  const add = DEFAULTS.slice(0, 2);
  if (s.length + add.length > MAX_SCREENS) return null;
  return [...(JSON.parse(JSON.stringify(add)) as typeof add), ...s.map(x => (add.some(a => a.name === x.name) ? { ...x, name: `${x.name} anterior`.slice(0, 20) } : x))];
}

/** Qué casillas ocupan todo el ancho, para llenar la pantalla sin huecos según la cantidad de datos. */
export function wideCells(fields: string[]): boolean[] {
  const n = fields.length;
  const wide = fields.map(f => !!FIELDS[f]?.wide);
  if (n <= 3 && !wide.includes(true)) return fields.map(() => true);
  const target = n >= 10 || wide.includes(true) ? 0 : n % 2 ? 1 : 2;
  for (let i = 0; i < target; i++) wide[i] = true;
  // Un dato solo en su fila se ensancha.
  let run: number[] = [];
  const close = () => { if (run.length % 2) wide[run[0]] = true; run = []; };
  wide.forEach((w, i) => (w ? close() : run.push(i)));
  close();
  return wide;
}
