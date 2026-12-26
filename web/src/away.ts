/** Lo que se rueda sin grabar: en pausa por accidente o con la app cerrada mucho rato. Se lleva una segunda cuenta aparte y la persona decide si se suma. */
import { haversine, type Live, type Pos } from "./engine";
export const ASK = 300, FAST = 15; // metros desde los que se pregunta; más de 54 km/h de promedio no fue en bicicleta
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const fork = (L: Live): Live => ({ ...copy(L), recording: true });
/** Une con una línea recta dos puntos entre los que no hubo registro. El tiempo sale del promedio que traía, porque no se sabe cuánto paró. */
export function bridge(S: Live, from: Pos, to: Pos) {
  const d = haversine(from, to), secs = (to.t - from.t) / 1000; if (d < ASK || secs <= 0) return;
  const v = S.moving > 60 ? Math.max(3, S.dist / S.moving) : 5.5, m = Math.min(secs, d / v);
  S.dist += d; S.moving += m; S.gap += secs; S.fix = { pos: to, dist: S.dist, moving: S.moving };
}
export type Away = { m: number; s: number };
export function extra(L: Live, S: Live | null): Away | null {
  if (!S) return null; const m = S.dist - L.dist, s = S.moving - L.moving;
  return m >= ASK && s > 0 && m / s <= FAST ? { m, s } : null;
}
