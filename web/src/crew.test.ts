import { expect, test } from "vitest";
import { mateGap, gap, gapText, readCode, splits, type LL, type Mate } from "./crew"; import { buildPath } from "./path";
const M = 1 / 111195, at = (m: number): LL => [4.8 + m * M, -74], track = Array.from({ length: 201 }, (_, i) => at(i * 10));
const mate = (id: number): Mate => ({ id, name: "Beto P.", me: false, owner: false, state: "on", lat: 0, lon: 0, ago: 0 });
test("quien viene por mi recorrido va atrás, medido por la vía", () => {
  const g = gap(at(2000), at(800), track, null, null); expect(g.side).toBe("atrás"); expect(g.m).toBeGreaterThan(1150); expect(g.m).toBeLessThan(1250); expect(gapText(g)).toBe("1,2 km atrás");
});
test("sin ruta no se inventa quién va adelante", () => { const g = gap(at(2000), at(2600), track, null, null); expect(g.side).toBe(""); expect(gapText(g)).toBe("a 600 m"); });
test("con ruta cargada sí se sabe", () => {
  const p = buildPath("x", 1, "x", [...track, at(3000)].map(([lat, lon]) => ({ lat, lon, ele: 2600 })));
  expect(gap(at(1000), at(1800), [], p, 1000).side).toBe("adelante"); expect(gapText(gap(at(1000), at(700), [], p, 1000))).toBe("300 m atrás");
});
test("ida y vuelta por la misma ruta toma el tramo más cercano", () => {
  const go = track.concat([...track].reverse()), p = buildPath("x", 1, "x", go.map(([lat, lon]) => ({ lat, lon, ele: null as any })));
  const g = gap(at(500), at(800), [], p, 3500); expect(g.side).toBe("atrás"); expect(Math.round(g.m / 100)).toBe(3);
});
test("juntos", () => expect(gapText(gap(at(0), at(10), track, null, null))).toBe("Contigo"));
test("avisa una vez y se rearma", () => {
  const n = new Map<number, boolean>(), s = (m: number) => splits(n, [{ mate: mate(1), gap: { m, side: "atrás" } }]).length;
  expect([1500, 300, 800, 1100, 1300, 900, 1200, 400, 1200].map(s)).toEqual([0, 0, 0, 1, 0, 0, 0, 0, 1]);
});
test("código o enlace", () => { expect(readCode(" abcd-2345 ")).toBe("ABCD2345"); expect(readCode("https://app.x.co/#g=ABCD2345")).toBe("ABCD2345"); expect(readCode("hola")).toBeNull(); });
test("dos que van juntos se ven juntos aunque el dato llegue tarde", () => {
  const hist = Array.from({ length: 60 }, (_, i) => ({ t: i * 1000, at: at(1530 + i * 8) })), m = { ...mate(1), lat: at(1530 + 47 * 8)[0], lon: -74, ago: 12 };
  expect(gapText(mateGap(m, 59000, at(1530 + 59 * 8), hist, track, null, null))).toBe("Contigo");
});
test("quien ya va por donde yo pasé después, va adelante", () => { const g = gap(at(1500), at(1800), track, null, null); expect(g.side).toBe("adelante"); expect(Math.round(g.m / 100)).toBe(3); });
