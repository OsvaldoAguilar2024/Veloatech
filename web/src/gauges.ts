/** Colores y nombres de zonas de los indicadores. */
export const HR_ZONES: [string, number, string][] = [["Z1 suave", .6, "#7b8a96"], ["Z2 fondo", .7, "#2f7fe0"], ["Z3 ritmo", .8, "#2f8a3f"], ["Z4 fuerte", .9, "#d2620a"], ["Z5 máximo", 1, "#c62828"]];
export const hrBands = (max?: number | null) => (max ? HR_ZONES.map(([, k, c]) => ({ to: max * k, c })) : []);
export const hrTag = (hr: number | null, max?: number | null) => { if (hr == null || !max) return null; if (hr < max / 2) return { t: "Muy suave", c: "#5b6b77" }; const z = HR_ZONES.find(x => hr < max * x[1]) ?? HR_ZONES[4]; return { t: z[0], c: z[2] }; };
export const CAD = [{ to: 75, c: "#e0a100" }, { to: 100, c: "#2f8a3f" }, { to: 130, c: "#e0a100" }];
export const cadTag = (c: number | null) => (!c ? null : c < 75 ? { t: "Baja", c: "#8a6200" } : c <= 100 ? { t: "Buen ritmo", c: "#2f7f3d" } : { t: "Alta", c: "#8a6200" });
/** La escala crece si se pasa de 60 km/h. */
export const speedTop = (maxMs: number) => (maxMs * 3.6 > 88 ? 120 : maxMs * 3.6 > 58 ? 90 : 60);
export type Tone = "" | "up" | "down";
/** Verde sobre el promedio, naranja por debajo. Con menos de medio km/h de diferencia conserva el color, para que no parpadee. */
export const speedTone = (v: number | null, avg: number | null, moving: number, was: Tone): Tone => (v == null || v < 1 || avg == null || moving < 60 ? "" : v >= avg + .5 ? "up" : v <= avg - .5 ? "down" : was);
