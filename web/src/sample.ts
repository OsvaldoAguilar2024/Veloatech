/** Subida de ejemplo para la vista previa del editor. */
import { buildPath } from "./path";
const G = [0, 0, 4, 6, 5, 8, 9, 7, 11, 12, 8, 6, 9, 5, 0, -3], pts = [{ lat: 4.7, lon: -74, ele: 2600 }];
for (const g of G) for (let k = 0; k < 10; k++) { const p = pts[pts.length - 1]; pts.push({ lat: p.lat + 50 / 111195, lon: -74, ele: p.ele + g / 2 }); }
const path = Object.assign(buildPath("ej", 0, "Ejemplo", pts, 20), { tm: [0, 1] }), climb = path.climbs[0] ?? null;
export const sample = { path, climb, pos: { d: 3500, off: false, back: 0 }, v: 3.17, rival: { diff: 24, me: 3500, him: 3390 } };
