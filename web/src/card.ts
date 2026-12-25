/** Imagen para compartir una salida. Se dibuja en el celular: ni la foto ni la imagen pasan por el servidor. */
import { haversine } from "./engine"; import { day, hms, nf } from "./format"; import { SYMBOL, WORD } from "./logo";
type LL = [number, number];
export const HIDE_M = 300;
const far = (a: LL, b: LL) => haversine({ lat: a[0], lon: a[1], ele: null, t: 0 }, { lat: b[0], lon: b[1], ele: null, t: 0 });
/** Quita todo lo que pase cerca del inicio o del final, también a la vuelta. Devuelve los tramos que quedan. */
export function hideEnds(track: LL[], m = HIDE_M): LL[][] {
  if (track.length < 2) return [];
  const a = track[0], b = track[track.length - 1], out: LL[][] = []; let cur: LL[] = [];
  for (const p of track) { if (far(p, a) > m && far(p, b) > m) cur.push(p); else { if (cur.length > 1) out.push(cur); cur = []; } }
  if (cur.length > 1) out.push(cur);
  return out;
}
/** Encaja los tramos en una caja sin deformarlos. */
export function fitBox(parts: LL[][], x: number, y: number, w: number, h: number): LL[][] {
  const all = parts.flat(); if (!all.length) return [];
  const k = Math.cos(all[0][0] * Math.PI / 180); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [la, lo] of all) { x0 = Math.min(x0, lo * k); x1 = Math.max(x1, lo * k); y0 = Math.min(y0, -la); y1 = Math.max(y1, -la); }
  const s = Math.min(w / Math.max(x1 - x0, 1e-6), h / Math.max(y1 - y0, 1e-6));
  return parts.map(p => p.map(([la, lo]) => [x + w / 2 + (lo * k - (x0 + x1) / 2) * s, y + h / 2 + (-la - (y0 + y1) / 2) * s]));
}
export type Card = { name: string; at: number; dist: number; moving: number; asc: number; parts: LL[][]; ele: number[] | null; photo: ImageBitmap | null; tall: boolean };
export const shareText = (dist: number) => `Rodé ${nf(dist / 1000, 1)} km con VelOAtech, mi celular como ciclocomputador. https://velo.oatech.com.co`;
const W = 1080;
function wrap(c: CanvasRenderingContext2D, t: string, w: number): string[] {
  const out = [""]; for (const x of t.split(/\s+/)) { const i = out.length - 1, n = (out[i] + " " + x).trim(); if (!out[i] || c.measureText(n).width <= w) out[i] = n; else out.push(x); }
  const l = out.slice(0, 2); if (out.length > 2) l[1] += "…";
  return l.map(s => { let z = s; while (z.length > 2 && c.measureText(z).width > w) z = z.replace(/…$/, "").slice(0, -1) + "…"; return z; });
}
export function draw(cv: HTMLCanvasElement, d: Card) {
  const H = d.tall ? 1920 : 1350, c = cv.getContext("2d")!, M = 72; cv.width = W; cv.height = H;
  // En un estado, la barra de arriba y la de responder tapan los bordes.
  const top = d.tall ? 190 : 72, low = H - (d.tall ? 190 : 64), F = (w: number, s: number, i = true) => `${i ? "italic " : ""}${w} ${s}px Exo, system-ui, sans-serif`;
  if (d.photo) {
    const s = Math.max(W / d.photo.width, H / d.photo.height), w = d.photo.width * s, h = d.photo.height * s; c.drawImage(d.photo, (W - w) / 2, (H - h) / 2, w, h);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#04121fcc"); g.addColorStop(.3, "#04121f1a"); g.addColorStop(.5, "#04121f33"); g.addColorStop(.78, "#04121fd9"); g.addColorStop(1, "#04121ff2"); c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else { const g = c.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, "#0a5ad6"); g.addColorStop(.5, "#083a94"); g.addColorStop(1, "#061a3c"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  // Altimetría de fondo, detrás de los números.
  if (d.ele && d.ele.length > 2) {
    const lo = Math.min(...d.ele), hi = Math.max(...d.ele), r = Math.max(hi - lo, 60), y0 = H - 330 - (d.tall ? 60 : 0), y = (e: number) => y0 - (e - lo) / r * (d.tall ? 420 : 300);
    c.beginPath(); c.moveTo(0, H); d.ele.forEach((e, i) => c.lineTo(i / (d.ele!.length - 1) * W, y(e))); c.lineTo(W, H); c.closePath();
    const g = c.createLinearGradient(0, y(hi), 0, H); g.addColorStop(0, d.photo ? "#12e0f84d" : "#12e0f859"); g.addColorStop(.55, "#12e0f81f"); g.addColorStop(1, "#12e0f800"); c.fillStyle = g; c.fill();
  }
  c.textBaseline = "alphabetic"; c.fillStyle = "#fff"; if (d.photo) { c.shadowColor = "#000a"; c.shadowBlur = 18; }
  c.font = F(800, 74); let y = top + 62; const title = wrap(c, d.name, W - 2 * M);
  title.forEach((t, i) => c.fillText(t, M, y + i * 80)); y += (title.length - 1) * 80 + 56;
  c.font = F(500, 36, false); c.fillStyle = "#d3e6ff"; c.fillText(day(d.at).replace(/^./, x => x.toUpperCase()), M, y);
  const stats = low - 170, big = stats - 150;
  // Recorrido
  const by = y + 70, bh = big - 250 - by, q = d.photo ? fitBox(d.parts, W - M - 290, y - 10, 280, 280) : fitBox(d.parts, M + 40, by, W - 2 * M - 80, bh); // Con foto va pequeño, para no taparla.
  c.lineJoin = c.lineCap = "round";
  for (const [w, col, bl] of [[26, "#04163266", 0], [13, "#12e0f8", d.photo ? 0 : 26]] as const) { c.lineWidth = d.photo ? w * .62 : w; c.strokeStyle = col; c.shadowColor = bl ? "#12e0f8" : "transparent"; c.shadowBlur = bl; for (const p of q) { c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); } }
  c.shadowBlur = 0; c.shadowColor = "transparent"; if (d.photo) { c.shadowColor = "#000a"; c.shadowBlur = 18; }
  // Números
  const km = nf(d.dist / 1000, d.dist < 99950 ? 1 : 0); c.fillStyle = "#fff"; c.font = F(800, 250); c.fillText(km, M - 10, big); const kw = c.measureText(km).width; c.font = F(700, 84); c.fillStyle = "#12e0f8"; c.fillText("km", M + kw + 14, big);
  const cols: [string, string, string][] = [["Tiempo", hms(d.moving), ""], ["Promedio", nf(d.moving ? d.dist / d.moving * 3.6 : null, 1), "km/h"], ["Ascenso", nf(d.asc), "m"]];
  const xs = [M, M + 330, M + 690];
  cols.forEach(([l, v, u], i) => { c.fillStyle = "#d3e6ff"; c.font = F(500, 34, false); c.fillText(l, xs[i], stats - 62); c.fillStyle = "#fff"; c.font = F(700, 68, false); c.fillText(v, xs[i], stats + 8); const w = c.measureText(v).width; if (u) { c.font = F(600, 32, false); c.fillText(u, xs[i] + w + 10, stats + 8); } });
  // Marca
  c.shadowBlur = 0; c.shadowColor = "transparent"; c.save(); c.translate(M, low - 54); const k = 420 / 1666; c.scale(k, k);
  for (const [x, yy, s, p] of [[0, 14, .63, SYMBOL], [415, 0, 1, WORD]] as const) { c.save(); c.translate(x, yy); c.scale(s, s); for (const [n, col] of [["a", "#fff"], ["b", "#4c9bff"], ["c", "#12e0f8"]] as const) { c.fillStyle = col; c.fill(new Path2D(p[n]), "evenodd"); } c.restore(); }
  c.restore(); c.font = F(600, 34, false); c.fillStyle = "#fff"; c.textAlign = "right"; c.fillText("velo.oatech.com.co", W - M, low - 10); c.textAlign = "left";
}
