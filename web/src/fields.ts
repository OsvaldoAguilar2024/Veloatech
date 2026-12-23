/** Catálogo de datos que el ciclista puede poner en sus pantallas. */
import { grade, mean, normalized, zoneOf, type Live } from "./engine";
import { hms, nf } from "./format";

export type Screen = { name: string; fields: string[] };
export type Now = { t: number; speed: number | null; wheel: boolean; power: number | null; p3: number | null; p10: number | null; p30: number | null; cad: number | null; hr: number | null; acc: number | null; ele: number | null };
export type Ctx = { L: Live; n: Now; ftp: number; kg: number | null };
type Needs = "" | "power" | "cad" | "hr";
export type Field = { label: string; unit: string; group: string; needs: Needs; get: (c: Ctx) => string; wide?: boolean; hint?: string };

const kmh = (v: number | null) => nf(v == null ? null : v * 3.6, 1);
const per = (a: number, b: number) => (b > 0 ? a / b : null);
const F = (label: string, unit: string, group: string, needs: Needs, get: Field["get"], hint?: string): Field => ({ label, unit, group, needs, get, hint });
const V = "Velocidad y distancia", T = "Tiempo", P = "Potencia", C = "Cadencia y frecuencia cardiaca (FC)", A = "Altitud", G = "Gráficos";
const intensity = (c: Ctx) => { const x = normalized(c.L); return x == null ? null : x / c.ftp; };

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
  grade: F("Pendiente", "%", A, "", c => nf(grade(c.L), 1), "Aproximada, con la altitud del GPS"),
  trace: { ...F("Mapa", "", G, "", () => "", "Mapa de calles y recorrido"), wide: true },
  zones: { ...F("Tiempo en zonas", "", G, "power", () => ""), wide: true },
};
export const GROUPS = [V, T, P, C, A, G];
export const NEEDS: Record<Needs, string> = { "": "", power: "Necesita potenciómetro", cad: "Necesita sensor de cadencia o potenciómetro", hr: "Necesita banda de frecuencia cardiaca y tu permiso" };
export const MAX_FIELDS = 10, MAX_SCREENS = 10;
export const DEFAULTS: Screen[] = [
  { name: "OATech", fields: ["speed", "dist", "time", "speed_avg", "speed_max", "asc", "clock"] }, // Todo sale del GPS: sin sensores no queda ninguna casilla vacía.
  { name: "Sensores", fields: ["speed", "dist", "asc", "hr", "cad"] },
  { name: "Mapa", fields: ["trace", "dist", "ele"] },
];
/** Aparece sola cuando se conecta un potenciómetro. */
export const POWER_SCREEN: Screen = { name: "Potencia", fields: ["p3", "p_avg", "np", "zone", "kj", "zones"] };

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
