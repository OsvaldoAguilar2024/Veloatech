import { describe, expect, it } from "vitest";
import { parseCsc, parsePower, rpm, Sensors } from "./ble";
import { newLive, normalized, step, toGpx, toRide, haversine, type Pos, type Reading } from "./engine";
const dv = (...b: number[]) => new DataView(new Uint8Array(b).buffer), pos = (m: number, t: number, ele = 2600): Pos => ({ lat: 4.6 + m / 111194.93, lon: -74, ele, t });
const rd = (o: Partial<Reading>): Reading => ({ speed: null, power: null, cad: null, hr: null, pos: null, ...o });

describe("sensores", () => {
  it("lee potencia con balance, torque, rueda y pedal", () => expect(parsePower(dv(0x35, 0, 250, 0, 99, 1, 1, 7, 0, 0, 0, 0, 8, 10, 0, 0, 4))).toEqual({ power: 250, wheel: { revs: 7, time: 2048, res: 2048, bits: 32 }, crank: { revs: 10, time: 1024, res: 1024, bits: 16 } }));
  it("calcula rpm aunque los contadores den la vuelta", () => { const a = parseCsc(dv(2, 255, 255, 0, 254)).crank!, b = parseCsc(dv(2, 0, 0, 0, 1)).crank!; expect(rpm(a, b)).toBeCloseTo(80); });
  it("baja a cero al dejar de pedalear y vuelve sin picos", () => {
    const got: number[] = [], s = new Sensors((_, v) => got.push(v), () => 2105, () => {}), c = (revs: number, time: number) => ({ crank: { revs, time, res: 1024, bits: 16 as const } });
    s.feed("csc", c(1, 0), 0); s.feed("csc", c(2, 1024), 1000); s.feed("csc", c(2, 1024), 2000); s.feed("csc", c(2, 1024), 4000);
    expect(got).toEqual([60, 0]);
  });
});
describe("salida", () => {
  it("1 hora a 10 m/s y 200 W", () => {
    const L = newLive("a", 1, 0);
    for (let s = 0; s <= 3600; s++) step(L, rd({ speed: 10, power: 200, pos: pos(s * 10, s * 1000) }), s * 1000, 200);
    expect(L.dist).toBeCloseTo(36000, 0); expect(L.moving).toBe(3600); expect(normalized(L)).toBeCloseTo(200); expect(L.kj).toBeCloseTo(720, 0); expect(L.gap).toBe(0); expect(L.zones[3]).toBe(3600);
  });
  it("recupera el tramo con la pantalla bloqueada", () => {
    const L = newLive("a", 1, 0);
    for (let s = 0; s <= 100; s++) step(L, rd({ speed: 10, pos: pos(s * 10, s * 1000) }), s * 1000, 200);
    step(L, rd({}), 400e3, 200);
    for (let s = 401; s <= 500; s++) step(L, rd({ speed: 10, pos: pos(s * 10, s * 1000) }), s * 1000, 200);
    expect(L.dist).toBeCloseTo(5000, -2); expect(L.moving).toBeCloseTo(500, -1); expect(Math.abs(L.gap - 300)).toBeLessThan(5);
  });
  it("túnel sin GPS no duplica distancia", () => {
    const L = newLive("a", 1, 0);
    for (let s = 0; s <= 300; s++) step(L, rd(s > 100 && s < 160 ? { speed: s < 104 ? 10 : null } : { speed: 10, pos: pos(s * 10, s * 1000) }), s * 1000, 200);
    expect(L.dist).toBeCloseTo(3000, -2);
  });
  it("no suma quieto ni ruido de altitud", () => { const L = newLive("a", 1, 0); for (let s = 0; s < 60; s++) step(L, rd({ speed: 0, pos: pos(0, s * 1000, 2600 + (s % 2) * 3) }), s * 1000, 200); expect([L.dist, L.moving, L.asc]).toEqual([0, 0, 0]); });
  it("tras más de 30 min cerrada lo toma como pausa", () => { const L = newLive("a", 1, 0); step(L, rd({ speed: 5, pos: pos(0, 0) }), 0, 200); step(L, rd({ speed: 5, pos: pos(9000, 4000e3) }), 4000e3, 200); expect([L.dist, L.gap]).toEqual([0, 0]); });
  it("exporta GPX escapado", () => { const L = newLive("a", 1, 1.7e12), p = step(L, rd({ speed: 5, power: 100, pos: pos(0, 1.7e12) }), 1.7e12, 200)!; const x = toGpx({ ...toRide(L, [p]), name: "A & <B>" }); expect(x).toContain("<power>100</power>"); expect(x).not.toContain("<B>"); });
  it("distancia conocida", () => expect(haversine(pos(0, 0), pos(1000, 0))).toBeCloseTo(1000, 0));
});

import { FIELDS, DEFAULTS, POWER_SCREEN, lacksNew, withNew, wideCells, type Ctx } from "./fields";
import { grade, lap } from "./engine";
describe("pantallas", () => {
  it("llena la pantalla sin huecos con 1 a 10 datos", () => {
    const ids = Object.keys(FIELDS).filter(f => !FIELDS[f].wide);
    for (let n = 1; n <= 10; n++) for (const f of [ids.slice(0, n), n > 1 ? [...ids.slice(0, n - 1), "trace"] : ["trace"], n > 2 ? [ids[0], "zones", ...ids.slice(1, n - 1)] : ["zones"]]) {
      let run = 0; for (const w of [...wideCells(f), true]) { if (w) { expect(run % 2).toBe(0); run = 0; } else run++; }
    }
  });
  it("los datos originales existen", () => [...DEFAULTS, POWER_SCREEN].forEach(s => s.fields.forEach(f => expect(FIELDS[f]).toBeTruthy())));
  it("suma las pantallas nuevas sin borrar las de la persona", () => {
    const mine = [{ name: "OATech", fields: ["speed", "dist"] }, { name: "Mía", fields: ["time"] }], n = withNew(mine)!;
    expect(lacksNew(mine)).toBe(true); expect(lacksNew(n)).toBe(false); expect(lacksNew([])).toBe(false);
    expect(n.map(s => s.name)).toEqual(["OATech", "Sensores", "OATech anterior", "Mía"]); expect(n.slice(2).map(s => s.fields)).toEqual(mine.map(s => s.fields));
    expect(withNew(Array(9).fill(mine[1]))).toBeNull();
  });
  it("la primera pantalla no necesita sensores", () => DEFAULTS[0].fields.forEach(f => expect(FIELDS[f].needs).toBe("")));
  it("calcula los datos derivados", () => {
    const L = newLive("a", 1, 0);
    for (let s = 0; s <= 3600; s++) step(L, rd({ speed: 5, power: 200, hr: 150, pos: pos(s * 5, s * 1000, 2600 + s * .3) }), s * 1000, 200);
    const c: Ctx = { L, ftp: 200, kg: 80, n: { t: 3700e3, speed: 5, wheel: false, power: 200, p3: 200, p10: 200, p30: 200, cad: null, hr: 150, acc: 5, ele: 2600 } }, g = (k: string) => FIELDS[k].get(c);
    expect([g("speed"), g("wkg"), g("pct_ftp"), g("zone"), g("if"), g("load"), g("kj"), g("cad"), g("elapsed")]).toEqual(["18,0", "2,5", "100", "Z4", "1,00", "100", "720", "--", "1:01:40"]);
    expect(grade(L)).toBeCloseTo(6, 1); lap(L); expect([g("p_lap"), g("time_lap"), g("last_lap"), g("laps")]).toEqual(["--", "00:00", "1:00:00", "2"]);
  });
});
