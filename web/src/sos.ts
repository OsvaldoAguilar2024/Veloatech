/** Mensaje de ayuda. El contacto se guarda solo en este celular. */
import { country, type Country } from "./country.svelte";
export type Contact = { name: string; phone: string };
export const contact = (): Contact | null => { try { const c = JSON.parse(localStorage.getItem("sos") ?? "null"); return c?.phone ? c : null; } catch { return null; } };
/** Con + o 00 se respeta el indicativo escrito. Sin él, a un número local se le pone el del país. */
export function phone(raw: string, c: Pick<Country, "dial" | "len" | "name"> | null = country()): string {
  const full = /^\s*(\+|00)/.test(raw); let d = raw.replace(/\D/g, "").replace(/^00/, "");
  if (!full && c) { const local = d.replace(/^0/, ""); if (local.length === c.len) d = c.dial + local; }
  if (d.length < 10 || d.length > 15 || (!full && !c && d.length < 11)) throw new Error("Escribe el número completo, con el + y el indicativo del país.");
  return d;
}
export function saveContact(c: Contact | null) { c ? localStorage.setItem("sos", JSON.stringify(c)) : localStorage.removeItem("sos"); }
export function helpText(pos: { lat: number; lon: number; t: number } | null, acc: number | null, now: number): string {
  if (!pos) return "Necesito ayuda. Voy en bicicleta y el celular no tiene mi ubicación. Llámame, por favor.";
  const min = Math.round((now - pos.t) / 60000), h = new Date(pos.t).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `Necesito ayuda. Voy en bicicleta y estoy aquí: https://maps.google.com/?q=${pos.lat.toFixed(6)},${pos.lon.toFixed(6)} (${min >= 2 ? `última ubicación, hace ${min} minutos` : `a las ${h}`}${acc != null && min < 2 ? `, precisión de ${Math.round(acc)} m` : ""}).`;
}
export const waLink = (text: string, to?: string) => `https://wa.me/${to ?? ""}?text=${encodeURIComponent(text)}`;
