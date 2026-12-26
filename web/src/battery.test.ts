import { expect, it } from "vitest";
import { batColor, feed, leftText, newMeter } from "./battery"; import { DEFAULTS, FIELDS, withBattery, type Ctx } from "./fields";
/** Gasta `h` por ciento cada hora y ve el nivel de 1 en 1, como Chrome. */
const ride = (h: (min: number) => number, mins: number, rate: number | null = null, v0 = .954) => {
  const m = newMeter(rate); let v = v0; const out: (number | null)[] = [];
  for (let s = 0; s < mins * 60; s++) { v -= h(s / 60) / 100 / 3600; const l = feed(m, Math.floor(v * 100 + 1e-6) / 100, s * 1000); if (s % 60 === 0) out.push(l == null ? null : l / 3600); } return out; };
const jump = (x: (number | null)[]) => Math.max(...x.slice(1).map((v, i) => (v != null && x[i] != null ? Math.abs(v - x[i]!) : 0)));
it("no salta y acierta", () => {
  const a = ride(() => 12, 120), first = a.findIndex(x => x != null); // 12 % por hora: con 95 %, unas 8 horas
  expect(first).toBeGreaterThanOrEqual(20); expect(first).toBeLessThan(40);
  a.forEach((x, i) => { if (x != null) expect(Math.abs(x - (95.4 - 12 * i / 60) / 12)).toBeLessThan(.6); }); expect(jump(a)).toBeLessThan(.15);
});
it("si el gasto cambia, se acerca sin brincos", () => { const a = ride(m => (Math.floor(m / 10) % 2 ? 20 : 8), 120); expect(jump(a)).toBeLessThan(.6); const z = a.filter(x => x != null) as number[]; z.forEach((x, i) => { if (i) expect(x - z[i - 1]).toBeLessThan(.45); }); });
it("con el gasto de salidas anteriores responde desde el comienzo", () => { const a = ride(() => 12, 60, .12 / 3600); expect(a[1]).toBeCloseTo(7.9, 0); expect(jump(a)).toBeLessThan(.15); });
it("al cargar empieza de nuevo", () => { const m = newMeter(); for (let i = 0; i < 9; i++) feed(m, .8 - i / 100, i * 300e3); expect(feed(m, .72, 2700e3)).not.toBeNull(); expect(feed(m, .9, 2800e3)).toBeNull(); });
it("escribe las horas redondeadas", () => {
  expect([leftText(null), leftText(5.1 * 3600), leftText(5.45 * 3600), leftText(3300), leftText(200)]).toEqual(["--", "5:00", "5:30", "0:50", "0:00"]);
  const g = (id: string, bat: any) => FIELDS[id].get({ n: { bat } } as Ctx);
  expect([g("bat", { level: .784, charging: false, left: 11700 }), g("bat_left", { level: .784, charging: false, left: 11700 }), g("bat_left", { level: .5, charging: true, left: null }), g("bat", null)]).toEqual(["78", "3:00", "--", "--"]);
});
it("cambia de color al bajar", () => expect([100, 41, 40, 21, 20, 5].map(p => batColor(p).bg)).toEqual(["#23823d", "#23823d", "#ffc400", "#ffc400", "#c62828", "#c62828"]));
it("suma la batería solo a la pantalla OATech que nadie cambió", () => {
  const old = { name: "OATech", fields: ["speed_g", "dist", "time", "asc_g", "speed_avg", "clock"] }, mine = { name: "Mía", fields: ["time"] };
  expect(withBattery([old, mine])).toEqual([DEFAULTS[0], mine]);
  expect(withBattery([{ ...old, fields: [...old.fields, "hr"] }])![0].fields).toEqual([...DEFAULTS[0].fields, "hr"]);
  expect(withBattery([{ ...old, fields: ["speed", "dist"] }, mine])).toBeNull(); expect(withBattery(DEFAULTS)).toBeNull();
});
