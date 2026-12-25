import { expect, it } from "vitest";
import { speedTone } from "./gauges";
it("colorea la velocidad frente al promedio sin parpadear", () => {
  expect(speedTone(25, 20, 300, "")).toBe("up"); expect(speedTone(15, 20, 300, "up")).toBe("down");
  expect(speedTone(20.3, 20, 300, "down")).toBe("down"); expect(speedTone(19.8, 20, 300, "up")).toBe("up");
  expect([speedTone(25, 20, 30, "up"), speedTone(0, 20, 300, "up"), speedTone(null, 20, 300, "up")]).toEqual(["", "", ""]);
});
