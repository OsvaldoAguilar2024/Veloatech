import { describe, expect, it } from "vitest";
import { PREFS, ahead, memo, movingPoints, rival, spoken, tick, tmAt } from "./coach"; import { buildPath, follow, type Follow } from "./path"; import { newLive, type Point } from "./engine"; import { wear } from "./bike"; import { helpText, phone, waLink } from "./sos";
const on = { ...PREFS, on: true }, no = { hr: null };
/** hacia el norte, v m/s, con una parada de 60 s a la mitad */
const ride = (secs: number, v: number, stop = 0): Point[] => { const o: Point[] = []; let m = 0, t = 1.79e12; for (let i = 0; i < secs; i++) { m += v; t += 1000; o.push([t, 4.7 + m / 111195, -74, 2600, null, null, null, v]); if (stop && i === secs >> 1) for (let k = 0; k < stop; k++) { t += 1000; o.push([t, 4.7 + m / 111195, -74, 2600, null, null, null, 0]); } } return o; };
it("dice los tiempos", () => expect([1, 45, 60, 72, 1500, 3600, 3900, 7320].map(spoken)).toEqual(["1 segundo", "45 segundos", "1 minuto", "1 minuto 12 segundos", "25 minutos", "1 hora", "1 hora 5 minutos", "2 horas 2 minutos"]));
describe("avisos", () => {
  const run = (p = on, secs = 3000, v = 8, hr: number | null = null) => { const L = newLive("a", 1, 0), m = memo(L), out: [number, string][] = []; for (let i = 1; i <= secs; i++) { L.dist += v; L.moving++; for (const t of tick(m, L, { hr }, p, null, null, null)) out.push([i, t]); } return out; };
  it("cada 5 km, agua a los 20 min y comida a los 45", () => { const o = run(); expect(o.map(x => x[0])).toEqual([625, 1200, 1250, 1875, 2400, 2500, 2700]); expect(o[0][1]).toBe("Kilómetro 5. Promedio 29. Tiempo 10 minutos."); expect(o[1][1]).toBe("Toma agua."); expect(o[6][1]).toBe("Come algo."); });
  it("junta agua y comida", () => expect(run({ ...on, km: 0, drink: 15, eat: 45 }, 2700).pop()![1]).toBe("Toma agua y come algo."));
  it("todo en nunca no dice nada", () => expect(run({ ...on, km: 0, drink: 0, eat: 0 })).toEqual([]));
  it("pulso alto sostenido, sin repetir a cada rato", () => { const o = run({ ...on, km: 0, drink: 0, eat: 0, hr: 170 }, 300, 8, 175); expect(o.map(x => x[0])).toEqual([10, 131, 252]); expect(o[0][1]).toBe("Pulso alto: 175."); });
  it("retomar una salida no repite lo pasado", () => { const L = newLive("a", 1, 0); L.dist = 25400; L.moving = 5000; const m = memo(L); L.dist += 8; L.moving++; expect(tick(m, L, no, on, null, null, null)).toEqual([]); });
});
describe("contra ti mismo", () => {
  const p = buildPath("r-1", 1, "x", movingPoints(ride(1000, 8, 60)));
  it("guarda el tiempo sin paradas", () => { expect(p.total).toBeCloseTo(7992, -1.5); expect(tmAt(p, p.total)).toBeCloseTo(999, -1); expect(tmAt(p, 4000)).toBeCloseTo(500, -1); });
  const race = (v: number, secs: number) => { let f: Follow | null = null, r = null; for (let i = 1; i <= secs; i++) { f = follow(p, { lat: 4.7 + v * i / 111195, lon: -74 }, f); r = rival(p, f, i, 0); } return r!; };
  it("más rápido va adelante y más lento atrás", () => { const a = race(10, 400), b = race(6, 400); expect(a.diff).toBeCloseTo(100, -1); expect(a.me).toBeGreaterThan(a.him); expect(b.diff).toBeCloseTo(-100, -1); expect(b.me).toBeLessThan(b.him); expect(Math.abs(race(8, 400).diff)).toBeLessThan(4); expect(ahead(100)).toBe("Vas 1 minuto 40 segundos adelante"); });
  it("avisa al salirse, al volver y al llegar", () => { const L = newLive("a", 1, 0), m = memo(L), out: string[] = []; let f: Follow | null = null; for (let i = 1; i <= 1100; i++) { L.dist += 8; L.moving++; f = follow(p, { lat: 4.7 + 8 * i / 111195, lon: -74 + (i > 300 && i < 340 ? .002 : 0) }, f); out.push(...tick(m, L, no, { ...on, km: 0, drink: 0, eat: 0 }, p, f, rival(p, f, i, 0))); } expect(out).toEqual(["Te saliste de la ruta.", "De nuevo en la ruta.", "Terminaste la ruta."]); });
});
it("el regreso va del final al inicio y no lleva tiempos", () => { const q = buildPath("back-1", 1, "", movingPoints(ride(1000, 8)).map(({ s: _s, ...x }) => x).reverse()); expect(q.tm).toBeUndefined(); expect(q.lat[0]).toBeGreaterThan(q.lat[q.lat.length - 1]); });
it("desgaste: suma solo las salidas desde el cambio", () => { const w = wear([{ name: "Cadena", limit: 100, used: 10, since: 5 }, { name: "Llanta", limit: 50, used: 0, since: 0 }], [{ started_at: 1, distance_m: 40000 }, { started_at: 6, distance_m: 5000 }]); expect(w.map(x => [x.name, x.km])).toEqual([["Llanta", 45], ["Cadena", 15]]); });
const CO = { dial: "57", len: 10, name: "Colombia" }; // fijo: el país sale de la zona horaria del equipo
it("ayuda", () => { expect(phone("300 123 4567", CO)).toBe("573001234567"); expect(phone("+52 55 1234 5678", CO)).toBe("525512345678"); expect(() => phone("12345", CO)).toThrow(); expect(helpText(null, null, 0)).toContain("Llámame"); const t = helpText({ lat: 4.861234, lon: -74.03, t: 0 }, 8, 1000); expect(t).toContain("q=4.861234,-74.030000"); expect(t).toContain("8 m"); expect(helpText({ lat: 1, lon: 1, t: 0 }, 8, 600000)).toContain("hace 10 minutos"); expect(waLink("a b&c", "57300")).toBe("https://wa.me/57300?text=a%20b%26c"); });
