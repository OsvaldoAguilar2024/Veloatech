/** Desgaste de la bicicleta según los kilómetros de las salidas. */
export type Part = { name: string; limit: number; used: number; since: number }; // límite y uso previo en km; desde (ms)
export const SUGGESTED: [string, number][] = [["Lubricar la cadena", 200], ["Cadena", 3000], ["Pastillas o zapatas de freno", 2500], ["Llantas", 4000], ["Revisión general", 3000]];
export const usage = (p: Part, rides: { started_at: number; distance_m: number }[]) => p.used + rides.reduce((a, r) => a + (r.started_at >= p.since ? r.distance_m : 0), 0) / 1000;
export type Wear = Part & { i: number; km: number; k: number };
export const wear = (parts: Part[], rides: { started_at: number; distance_m: number }[]): Wear[] => parts.map((p, i) => { const km = usage(p, rides); return { ...p, i, km, k: km / p.limit }; }).sort((a, b) => b.k - a.k);
