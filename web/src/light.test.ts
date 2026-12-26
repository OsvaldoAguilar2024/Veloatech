import { expect, it, vi } from "vitest";
vi.mock("./app.svelte", () => ({ app: {} }));
import { readLum } from "./light.svelte";
it("recuerda el brillo unas horas y nunca deja la pantalla negra", () => { expect([readLum("60 1000", 2000), readLum("60 1000", 9 * 3600e3), readLum("5 1000", 2000), readLum(null, 0), readLum("x", 0)]).toEqual([60, 100, 100, 100, 100]); });
