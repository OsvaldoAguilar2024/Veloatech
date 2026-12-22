export const nf = (x: number | null | undefined, d = 0) => (x == null ? "--" : x.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d }));
export const hms = (s: number) => { s = Math.floor(s); const p = (n: number) => String(n).padStart(2, "0"); return (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + p(Math.floor(s / 60) % 60) + ":" + p(s % 60); };
export const day = (t: number) => new Date(t).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
