import { expect, it } from "vitest";
import { byZone, COUNTRIES } from "./country.svelte"; import { phone } from "./sos";
it("deduce el país por la zona horaria", () => {
  expect(["America/Bogota", "America/Argentina/Ushuaia", "America/Havana", "America/Lima", "America/Mexico_City", "Europe/Madrid", "Asia/Tokyo"].map(z => byZone(z)?.cc ?? null)).toEqual(["CO", "AR", "CU", "PE", "MX", "ES", null]);
  for (const c of COUNTRIES) { expect(c.sos.length).toBeGreaterThan(0); for (const [n] of c.sos) expect(n).toMatch(/^\d{3}$/); }
});
it("completa el indicativo del país", () => {
  const c = (cc: string) => COUNTRIES.find(x => x.cc === cc)!;
  expect(phone("300 123 4567", c("CO"))).toBe("573001234567"); expect(phone("+57 300 123 4567", c("AR"))).toBe("573001234567"); expect(phone("573001234567", c("CO"))).toBe("573001234567");
  expect(phone("11 2345 6789", c("AR"))).toBe("5491123456789"); expect(phone("098 765 4321", c("EC"))).toBe("593987654321"); expect(phone("5 234 5678", c("CU"))).toBe("5352345678"); expect(phone("0412 123 4567", c("VE"))).toBe("584121234567"); expect(phone("+53 5 2345678", c("CO"))).toBe("5352345678");
  expect(() => phone("12345", c("CO"))).toThrow(); expect(() => phone("300 123 4567", null)).toThrow();
});
