import { expect, it } from "vitest";
import { ALTOS, type Alto } from "./altos"; import { along, climb, gapShort, newRace, podium, said, standing } from "./podium"; import type { Mate } from "./crew";
/** Recorre el alto a velocidad pareja, un punto por segundo, con ruido de GPS. */
function ride(a: Alto, from: number, to: number, v: number, t0 = 1e6, noise = 0, skip: [number, number] = [0, 0]) {
  const r = newRace(), out: { at: number; s: number | null }[] = [], D = [0]; for (let i = 1; i < a.pts.length; i++) D.push(D[i - 1] + along([a.pts[i - 1], a.pts[i]], ...a.pts[i]).d);
  const at = (d: number) => { let i = 1; while (i < D.length - 1 && D[i] < d) i++; const f = (d - D[i - 1]) / (D[i] - D[i - 1]); return [0, 1].map(k => a.pts[i - 1][k] + (a.pts[i][k] - a.pts[i - 1][k]) * f) as [number, number]; };
  const n = Math.abs(to - from) / v, w = Math.sign(to - from);
  for (let i = 0; i <= n; i++) { if (i >= skip[0] && i < skip[1]) continue; const [la, lo] = at(from + w * i * v), e = noise * Math.sin(i * 1.7) / 111000; const x = climb(r, a, la + e, lo + e, t0 + i * 1000); if (x) out.push(x); }
  return { r, out };
}
const [A, P] = ALTOS;
it("cronometra la subida completa en los dos altos", () => { for (const a of ALTOS) { const L = a.b - a.a, { out } = ride(a, 0, a.b + 100, 4.3); expect(out.length).toBe(1); expect(out[0].s!).toBeCloseTo(L / 4.3, -1); expect(Math.abs(out[0].s! - L / 4.3)).toBeLessThan(1); } });
it("los largos coinciden con la subida real", () => { expect(A.b - A.a).toBeGreaterThan(3000); expect(A.b - A.a).toBeLessThan(3500); expect(P.b - P.a).toBeGreaterThan(5500); expect(P.b - P.a).toBeLessThan(6200); });
it("aguanta el ruido del GPS", () => { const { out } = ride(A, 0, A.b + 100, 5, 1e6, 6); expect(out.length).toBe(1); expect(Math.abs(out[0].s! - (A.b - A.a) / 5)).toBeLessThan(3); });
it("bajando no cuenta, ni pasar solo por la meta", () => { expect(ride(A, A.b + 150, 0, 9).out).toEqual([]); expect(ride(A, A.b - 400, A.b + 100, 5).out).toEqual([]); });
it("quien se une a mitad de camino llega, pero sin tiempo de subida", () => { const { out } = ride(A, 700, A.b + 100, 5); expect(out.length).toBe(1); expect(out[0].s).toBeNull(); });
it("un hueco de señal a mitad de la subida no la daña", () => { const { out } = ride(A, 0, A.b + 100, 5, 1e6, 0, [200, 290]); expect(out.length).toBe(1); expect(out[0].s!).toBeCloseTo((A.b - A.a) / 5, -1); });
const m = (id: number, at: number | null, s: number | null = null, me = false, race = true): Mate => ({ id, name: `C${id}`, me, owner: false, state: "on", lat: null, lon: null, ago: null, race, at, s });
it("ordena por llegada, empata a menos de 2 segundos y premia el mejor tiempo", () => {
  const r = podium([m(1, 60000, 900), m(2, 42000, 910, true), m(3, null), m(4, 43500, 905), m(5, 1000, 1, false, false)]);
  expect(r.map(x => [x.m.id, x.place, x.gap, x.best])).toEqual([[2, 1, 0, false], [4, 1, 0, false], [1, 3, 18, true]]);
});
it("dice el puesto", () => {
  const two = [m(1, 0), m(2, 18200, 900, true)];
  expect(standing(podium(two), A.art)).toBe("Segundo, a 18 segundos de C1."); expect(standing(podium([m(2, 5, 9, true)]), A.art)).toBe("Primero en el Alto de Arepas. La copa es tuya.");
  expect(standing(podium([m(1, 0), m(2, 900, 9, true)]), A.art)).toBe("Primero, con el mismo tiempo de C1."); expect(standing(podium([m(1, 0)]), A.art)).toBeNull();
  expect(standing(podium([{ ...m(1, 0), name: "Ana R." }, m(2, 7000, 9, true)]), A.art)).toBe("Segundo, a 7 segundos de Ana R.");
  expect([said(872), said(60), said(1), gapShort(59.7), gapShort(200)]).toEqual(["14 minutos 32 segundos", "1 minuto", "1 segundo", "1:00", "3:20"]);
});
