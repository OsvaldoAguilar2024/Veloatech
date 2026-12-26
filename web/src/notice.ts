/** Cómo se ve en grande cada aviso hablado. Cálculo puro: recibe la frase y devuelve ícono, texto y color. */
export type Notice = { icon: "km" | "drop" | "food" | "both" | "hr" | "peak" | "cup" | "warn" | "bat" | "crew" | "pin"; num?: string; big: string; small: string[]; tone: "info" | "water" | "food" | "alert" | "good" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), end = (s: string) => s.replace(/\.$/, "").trim();
export function notice(t: string): Notice {
  let m = t.match(/^Kilómetro (\d+)\. Promedio (\d+)\. Tiempo ([^.]+)\.(?: (.+)\.)?$/);
  if (m) return { icon: "km", num: m[1], big: m[4] ?? `Promedio ${m[2]} km/h`, small: [...(m[4] ? [`Promedio ${m[2]} km/h`] : []), cap(m[3])], tone: "info" };
  if (/^Toma agua y come/.test(t)) return { icon: "both", big: "Agua y comida", small: [], tone: "food" };
  if (/^Toma agua/.test(t)) return { icon: "drop", big: "Toma agua", small: [], tone: "water" };
  if (/^Come algo/.test(t)) return { icon: "food", big: "Come algo", small: [], tone: "food" };
  if ((m = t.match(/^Pulso alto: (\d+)/))) return { icon: "hr", num: m[1], big: "Pulso alto", small: [], tone: "alert" };
  if ((m = t.match(/^Empieza la subida (\d+ de \d+): ([\d.,]+) kilómetros al (\d+) por ciento/))) return { icon: "peak", big: `${m[2]} km al ${m[3]} %`, small: [`Subida ${m[1]}`], tone: "info" };
  if ((m = t.match(/^Batería al (\d+) por ciento\. (.+)$/))) return { icon: "bat", num: `${m[1]} %`, big: "Batería baja", small: [end(m[2])], tone: "alert" };
  const k = end(t).match(/^(.*?[a-záéíóú\d]{2})\. (.+)$/), a = k ? k[1] : end(t), small = k ? [k[2]] : []; // «Carolina D. quedó» no se parte
  if (/subida|corona/i.test(a)) return { icon: "peak", big: a, small, tone: /^(Terminaste|Coronaste)/.test(a) ? "good" : "info" };
  if (/copa|^(Primero|Segundo|Tercero|\d+\.º)/.test(a)) return { icon: "cup", big: a, small, tone: "good" };
  if (/saliste|contrario/.test(a)) return { icon: "warn", big: a, small, tone: "alert" };
  if (/de nuevo en la ruta|punto de inicio|Terminaste/i.test(a)) return { icon: "pin", big: a, small, tone: "good" };
  return { icon: "crew", big: a, small, tone: "info" };
}
