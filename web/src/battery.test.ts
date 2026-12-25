import { expect, it } from "vitest";
import { batColor, timeLeft } from "./battery"; import { DEFAULTS, FIELDS, withBattery, type Ctx } from "./fields";
it("calcula cuánto alcanza la batería sin inventar", () => {
  expect(timeLeft({ v: .8, t: 0 }, { v: .6, t: 3600e3 })).toBeCloseTo(10800);
  expect(timeLeft({ v: .8, t: 0 }, { v: .79, t: 3600e3 })).toBeNull();
  expect(timeLeft({ v: .8, t: 0 }, { v: .7, t: 300e3 })).toBeNull();
  const g = (id: string, bat: any) => FIELDS[id].get({ n: { bat } } as Ctx);
  expect([g("bat", { level: .784, charging: false, left: 11700 }), g("bat_left", { level: .784, charging: false, left: 11700 }), g("bat_left", { level: .5, charging: true, left: null }), g("bat", null)]).toEqual(["78", "3:15", "--", "--"]);
});
it("cambia de color al bajar", () => expect([100, 41, 40, 21, 20, 5].map(p => batColor(p).bg)).toEqual(["#23823d", "#23823d", "#ffc400", "#ffc400", "#c62828", "#c62828"]));
it("suma la batería solo a la pantalla OATech que nadie cambió", () => {
  const old = { name: "OATech", fields: ["speed_g", "dist", "time", "asc_g", "speed_avg", "clock"] }, mine = { name: "Mía", fields: ["time"] };
  expect(withBattery([old, mine])).toEqual([DEFAULTS[0], mine]);
  expect(withBattery([{ ...old, fields: [...old.fields, "hr"] }])![0].fields).toEqual([...DEFAULTS[0].fields, "hr"]);
  expect(withBattery([{ ...old, fields: ["speed", "dist"] }, mine])).toBeNull(); expect(withBattery(DEFAULTS)).toBeNull();
});
