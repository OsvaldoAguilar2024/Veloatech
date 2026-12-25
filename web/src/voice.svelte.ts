/** Voz del celular. Si no hay voz en español, suena un tono y vibra. */
import { PREFS, type Prefs } from "./coach";
const load = (): Prefs => { try { return { ...PREFS, ...JSON.parse(localStorage.getItem("voice") ?? "{}") }; } catch { return { ...PREFS }; } };
export const voice = $state<{ p: Prefs; mute: boolean }>({ p: load(), mute: false });
export function setVoice(p: Partial<Prefs>) { Object.assign(voice.p, p); try { localStorage.setItem("voice", JSON.stringify(voice.p)); } catch { /* */ } }
const synth: SpeechSynthesis | undefined = (globalThis as any).speechSynthesis;
/** Android puede escribir el idioma con guion bajo: es_US. */
const norm = (l: string) => l.toLowerCase().replace(/_/g, "-");
const all = () => synth?.getVoices() ?? [];
export function pickVoice(list: { lang: string; localService: boolean }[]) { const ORDER = ["es-co", "es-us", "es-419", "es-mx"], k = (x: { lang: string; localService: boolean }) => { const i = ORDER.indexOf(norm(x.lang)); return (i < 0 ? 9 : i) + (x.localService ? 0 : 20); }; return list.filter(x => /^(es|spa)(-|$)/.test(norm(x.lang))).sort((a, b) => k(a) - k(b))[0]; }
/** La lista llega tarde o vacía en algunos celulares: solo se descarta la voz si hay otras y ninguna es en español. */
const can = () => !!synth && (!all().length || !!pickVoice(all()));
export const heard = $state({ ok: can() });
synth?.addEventListener?.("voiceschanged", () => (heard.ok = can()));
let audio: AudioContext | null = null;
function beep() {
  try { audio ??= new AudioContext(); void audio.resume(); const t = audio.currentTime; for (const [i, f] of [660, 880].entries()) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.25, t + i * .18); g.gain.exponentialRampToValueAtTime(.001, t + i * .18 + .16); o.connect(g).connect(audio.destination); o.start(t + i * .18); o.stop(t + i * .18 + .17); } } catch { /* */ }
  navigator.vibrate?.([200, 100, 200]);
}
let cur: SpeechSynthesisUtterance | null = null; // Chrome la pierde a mitad de frase si nadie la guarda.
/** Dice el texto. Si la voz no arranca en 4 segundos, suena el tono. Al probar, avisa qué pasó. */
export function speak(text: string, test = false): Promise<"voz" | "tono"> {
  if (!voice.p.on || (voice.mute && !test)) return Promise.resolve("tono");
  const tone = () => { beep(); return "tono" as const; };
  if (!synth || !can()) return Promise.resolve(tone());
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text), v = pickVoice(all()) as SpeechSynthesisVoice | undefined;
    if (v) u.voice = v;
    u.lang = v ? norm(v.lang).replace(/-([a-z]{2})$/, (_, r) => "-" + r.toUpperCase()) : "es-US"; u.rate = 1; u.volume = 1;
    let end = false; const fin = (r: "voz" | "tono") => { if (!end) { end = true; clearTimeout(t); done(r); } };
    const t = setTimeout(() => { if (end) return; end = true; synth.cancel(); done(tone()); }, 4000);
    u.onstart = u.onend = () => fin("voz");
    u.onerror = e => { if (e.error === "interrupted" || e.error === "canceled") fin("voz"); else if (!end) { fin("tono"); beep(); } };
    if (test || synth.pending) synth.cancel(); // Que no se acumulen avisos viejos ni quede uno trabado.
    synth.resume?.(); cur = u;
    if (test) setTimeout(() => synth.speak(u), 80); else synth.speak(u); // Justo después de cancelar, algunos Android ignoran la frase.
  });
}
