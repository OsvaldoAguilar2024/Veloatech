import { expect, it } from "vitest";
import { device } from "./device";
const A = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) ", I = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 ";
it("reconoce dónde se puede instalar", () => {
  expect(device(A + "Chrome/143.0.0.0 Mobile Safari/537.36")).toEqual({ ios: false, android: true, inApp: false, chrome: true });
  expect(device("Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0]")).toMatchObject({ inApp: true, chrome: false });
  expect(device(A + "SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36").chrome).toBe(false);
  expect(device(I + "Mobile/15E148 [FBAN/FBIOS;FBAV/490]")).toMatchObject({ ios: true, inApp: true });
  expect(device("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0 Safari/537.36")).toMatchObject({ ios: false, android: false });
});
