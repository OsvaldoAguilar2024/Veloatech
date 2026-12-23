import { describe, expect, it } from "vitest";
import { buildPath, climbAt, findClimbs, follow, gradeAt, reversed, slices, type Follow } from "./path";
import { FIELDS, type Ctx } from "./fields"; import { newLive } from "./engine";
import { remembered } from "./ble";
/** tramos: [metros, %], cada 50 m, hacia el norte. noise en metros. */
const mk = (t: [number, number][], noise = 0) => { const p = [{ lat: 4.7, lon: -74, ele: 2600 }]; let e = 2600; for (const [m, g] of t) for (let k = 0; k < m / 50; k++) { e += g / 2; p.push({ lat: p[p.length - 1].lat + 50 / 111195, lon: -74, ele: e + noise * Math.sin(p.length * 1.7) }); } return p; };
const b = (t: [number, number][], noise = 0, s = 60) => buildPath("a", 1, "x", mk(t, noise), s);
describe("subidas", () => {
  it("encuentra una subida con sus límites y desnivel", () => { const p = b([[3000, 0], [6000, 7], [2000, 0]]); expect(p.climbs.length).toBe(1); const c = p.climbs[0]; expect(Math.abs(c.a - 3000)).toBeLessThan(200); expect(Math.abs(c.b - 9000)).toBeLessThan(200); expect(c.gain).toBeGreaterThan(400); expect(p.total).toBeCloseTo(11000, -1.5); expect(Math.abs(p.up - 420)).toBeLessThan(8); });
  it("separa dos subidas y aguanta un descanso corto", () => { expect(b([[1000, 0], [3000, 6], [2000, -5], [2500, 8], [1000, 0]]).climbs.length).toBe(2); expect(b([[1000, 0], [2000, 7], [300, -1], [2000, 7], [1000, 0]]).climbs.length).toBe(1); });
  it("un falso plano largo antes no esconde la subida", () => { const c = b([[9000, 1], [4000, 7], [6000, .5]]).climbs; expect(c.length).toBe(1); expect(c[0].a).toBeGreaterThan(8000); });
  it("terreno plano con ruido de GPS no inventa subidas", () => expect(b([[20000, 0]], 6, 120).climbs).toEqual([]));
  it("cierra la subida que termina con la ruta", () => expect(b([[1000, 0], [4000, 6]]).climbs.length).toBe(1));
  it("sin altitud no hay subidas pero sí ruta", () => { const p = buildPath("a", 1, "", mk([[2000, 5]]).map(x => ({ ...x, ele: null }))); expect([p.e, p.climbs.length]).toEqual([null, 0]); });
  it("rechaza rutas vacías", () => { expect(() => buildPath("a", 1, "", [])).toThrow(); expect(() => buildPath("a", 1, "", mk([[100, 0]]))).toThrow(); });
  it("los tramos cubren toda la subida", () => { const p = b([[1000, 0], [6000, 7], [1000, 0]]), c = p.climbs[0], s = slices(p, c); expect(s[0].a).toBe(c.a); expect(s[s.length - 1].b).toBe(c.b); s.slice(1).forEach((x, i) => expect(x.a).toBe(s[i].b)); expect(s.length).toBeLessThanOrEqual(13); });
});
describe("posición en la ruta", () => {
  const p = b([[2000, 0], [4000, 6], [2000, 0]]), at = (m: number, dx = 0) => ({ lat: 4.7 + m / 111195, lon: -74 + dx / 110900 });
  const go = (from: number, to: number, s: number, f: Follow | null = null) => { for (let m = from; s > 0 ? m <= to : m >= to; m += s) f = follow(p, at(m, 8), f); return f!; };
  it("avanza y detecta la subida activa", () => { const f = go(0, 4000, 8); expect(Math.abs(f.d - 4000)).toBeLessThan(40); expect(climbAt(p, f)).toBe(0); expect(climbAt(p, go(4000, 7000, 8, f))).toBe(-1); expect(gradeAt(p, 4000)).toBeCloseTo(6, 0); });
  it("se sale y vuelve", () => { let f = go(0, 1000, 8); f = follow(p, at(1200, 300), f); expect(f.off).toBe(true); f = follow(p, at(1900, 5), f); expect(f.off).toBe(false); expect(Math.abs(f.d - 1900)).toBeLessThan(60); });
  it("nota el sentido contrario", () => { const f = go(6000, 4500, -8); expect(reversed(f)).toBe(true); expect(climbAt(p, f)).toBe(-1); });
  it("ida y vuelta por la misma vía", () => { const a = mk([[3000, 5]]), q = buildPath("a", 1, "", [...a, ...[...a].reverse().slice(1)]); let f: Follow | null = null; for (let m = 0; m <= 6000; m += 7) f = follow(q, at(m <= 3000 ? m : 6000 - m, 5), f); expect(q.total).toBeCloseTo(6000, -2); expect(f!.d).toBeGreaterThan(5900); });
  it("calcula lo que falta", () => { const L = newLive("a", 1, 0), f = go(0, 4000, 8), c: Ctx = { L, ftp: 200, kg: null, n: {} as any, r: { path: p, pos: f, climb: p.climbs[0], v: 4 } }; expect(FIELDS.climb_left.get(c)).toMatch(/^2,[01]$/); expect(Math.abs(Number(FIELDS.climb_up.get(c)) - 120)).toBeLessThan(6); expect(FIELDS.climb_eta.get(c)).toMatch(/^08:/); expect(FIELDS.climb_left.get({ ...c, r: null })).toBe("--"); });
});
it("sin memoria de sensores no falla", () => expect(remembered()).toEqual({}));
