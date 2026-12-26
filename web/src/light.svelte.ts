/** Atenuar la pantalla durante la salida. Una página web no puede cambiar el brillo del celular: solo oscurecer lo que dibuja. */
import { app } from "./app.svelte";
export const MIN = 35, KEEP = 8 * 3600e3; // nunca queda negra; a las 8 horas vuelve a 100, para no amanecer con la pantalla oscura
export const readLum = (raw: string | null, now: number): number => { const [v, t] = (raw ?? "").split(" ").map(Number); return v >= MIN && v < 100 && now - t < KEEP ? v : 100; };
const get = () => { try { return localStorage.getItem("lum"); } catch { return null; } };
export const light = $state({ lum: readLum(get(), Date.now()) });
export function setLum(v: number) { light.lum = Math.min(100, Math.max(MIN, Math.round(v))); try { light.lum === 100 ? localStorage.removeItem("lum") : localStorage.setItem("lum", `${light.lum} ${Date.now()}`); } catch { /* */ } }
export const freshLum = () => { light.lum = readLum(get(), Date.now()); };
export function setDark(v: boolean | null) { app.dark = v; try { localStorage.setItem("dark", JSON.stringify(v)); } catch { /* */ } }
