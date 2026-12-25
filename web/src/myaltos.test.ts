import { expect, it } from "vitest";
import { build, limits, LEAD, TAIL } from "./myaltos.svelte"; import { buildPath } from "./path"; import { climb, newRace, size } from "./podium"; import { art, own, toArt } from "./altos";
// Sale de la casa, 1 km plano, sube 3 km en curvas y sigue 1 km plano.
const deg = 1 / 110574, noise = (i: number) => Math.sin(i * 12.9) * 2.5 * deg;
const raw = Array.from({ length: 1001 }, (_, i) => { const d = i * 5; return { lat: 4.7 + d * deg + noise(i), lon: -74 + Math.sin(d / 150) * 60 * deg + noise(i + 7), ele: 2600 + Math.min(180, Math.max(0, d - 1000) * .06) }; });
const p = buildPath("x", 1, "S", raw, 120);
it("crea un alto que el cronómetro reconoce", () => {
  expect(p.climbs.length).toBe(1); const c = p.climbs[0], L = limits(p, c)!, a = Math.ceil(Math.max(L.lo + LEAD, c.a) / 20) * 20, b = Math.floor(Math.min(L.hi - TAIL, c.b) / 20) * 20, h = build(p, a, b, L);
  expect(L.cut).toBe(false); expect(h.pts.length).toBeLessThan(300); expect(h.b).toBeLessThan(size(h.pts)); expect(h.gain).toBeGreaterThan(140); expect(h.a).toBeGreaterThan(50);
  const r = newRace(), A = own({ id: "u1", name: "Alto de Prueba", ...h }); let x = null; raw.forEach((q, i) => { x ??= climb(r, A, q.lat, q.lon, i * 1200); });
  expect(x).not.toBeNull(); expect(x!.s).toBeGreaterThan(400);
  const d = newRace(); let y = null; [...raw].reverse().forEach((q, i) => { y ??= climb(d, A, q.lat, q.lon, i * 600); }); expect(y).toBeNull(); // bajando no cuenta
});
it("no muestra la casa", () => {
  const home = buildPath("y", 1, "S", raw.slice(200), 120), c = home.climbs[0], L = limits(home, c)!; // empieza a subir desde la puerta
  expect(L.cut).toBe(true); expect(L.lo).toBeGreaterThan(150);
});
it("nombra con y sin artículo", () => { expect(toArt(art("Alto de Letras"))).toBe("al Alto de Letras"); expect(toArt(art("La Línea"))).toBe("a La Línea"); });
