import { expect, it } from "vitest";
import { halt, moves, newHalt } from "./halt";
const run = (s: (boolean | null)[]) => { const h = newHalt(); return s.map((m, i) => ({ stop: "R", go: "V" } as Record<string, string>)[halt(h, m, i * 1000) ?? ""] ?? "-").join(""); };
it("rojo al detenerse y verde al arrancar", () => {
  expect(run([true, true, false, false, false, false, false, true, true, true, true])).toBe("-----RRVVV-");
  expect(run([true, false, false, true, true])).toBe("-----"); // una frenada corta no avisa
  expect(run([false, false, false, false, null, true])).toBe("---R--"); // sin señal se quita y no inventa un arranque
});
it("sabe si hay movimiento", () => { expect([moves(5, null), moves(0, 0), moves(0, 180), moves(null, null), moves(null, 0), moves(null, 90)]).toEqual([true, false, true, null, null, true]); });
