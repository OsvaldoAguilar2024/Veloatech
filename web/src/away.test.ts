import { expect, it } from "vitest";
import { bridge, extra, fork } from "./away"; import { newLive, step } from "./engine";
const at = (m: number, t: number) => ({ lat: 4.7 + m / 110574, lon: -74, ele: 2600, t }), go = (L: any, a: number, b: number, d0: number) => { for (let i = a; i < b; i++) step(L, { speed: 6, power: null, cad: null, hr: null, pos: at(d0 + (i - a) * 6, i * 1000) }, i * 1000, 200); };
it("sigue contando en pausa y solo suma si la persona quiere", () => {
  const L = newLive("a", 1, 0); go(L, 0, 600, 0); const S = fork(L); // pausa en el km 3,6; la segunda cuenta sigue
  go(S, 600, 1200, 3600); const x = extra(L, S)!; expect(x.m).toBeGreaterThan(3500); expect(x.m).toBeLessThan(3700); expect(L.dist).toBeLessThan(3650); expect(extra(L, null)).toBeNull();
});
it("con la app cerrada une en línea recta", () => {
  const L = newLive("a", 1, 0); go(L, 0, 600, 0); const S = fork(L); bridge(S, at(3594, 599e3), at(12000, 3600e3)); const x = extra(L, S)!;
  expect(x.m).toBeGreaterThan(8300); expect(x.m).toBeLessThan(8500); expect(x.m / x.s).toBeCloseTo(6, 0);
  const Q = fork(L); bridge(Q, at(3594, 599e3), at(3700, 3600e3)); expect(extra(L, Q)).toBeNull(); // un café no suma
});
it("no ofrece sumar lo que se hizo en carro por carretera", () => { const L = newLive("a", 1, 0), S = fork(L); S.dist = 20000; S.moving = 1000; expect(extra(L, S)).toBeNull(); });
it("más de 30 minutos cerrada deja la última posición", () => { const L = newLive("a", 1, 0); go(L, 0, 600, 0); step(L, { speed: 6, power: null, cad: null, hr: null, pos: at(12000, 3600e3) }, 3600e3, 200); expect(L.last?.t).toBe(599e3); expect(L.dist).toBeLessThan(3650); });
