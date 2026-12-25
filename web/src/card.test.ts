import { expect, test } from "vitest";
import { fitBox, hideEnds } from "./card";
const M = 1 / 111195, at = (y: number, x = 0) => [4.8 + y * M, -74 + x * M] as [number, number], line = Array.from({ length: 201 }, (_, i) => at(i * 10));
test("oculta los dos extremos", () => { const p = hideEnds(line); expect(p.length).toBe(1); expect(Math.round((p[0][0][0] - 4.8) / M)).toBe(310); expect(Math.round((p[0].at(-1)![0] - 4.8) / M)).toBe(1690); });
test("al volver por la misma vía tampoco se ve la casa", () => { const p = hideEnds([...line, ...[...line].reverse()]); for (const t of p.flat()) expect((t[0] - 4.8) / M).toBeGreaterThan(300); expect(p.flat().length).toBeGreaterThan(300); });
test("si pasa por la casa a mitad del camino, se parte en dos", () => { const p = hideEnds([...line, ...[...line].reverse(), ...line, ...[...line].reverse()]); expect(p.length).toBe(2); });
test("una salida corta queda sin recorrido", () => expect(hideEnds(line.slice(0, 40))).toEqual([]));
test("encaja sin deformar", () => { const q = fitBox([[at(0), at(1000), at(1000, 500)]], 0, 0, 800, 400)[0]; expect(q[1][1]).toBeCloseTo(0); expect(q[0][1]).toBeCloseTo(400); expect(q[2][0] - q[1][0]).toBeCloseTo(200, -1); });
