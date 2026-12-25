/** Voz del celular. Si no hay voz en español, suena un tono y vibra. */
import { PREFS, type Prefs } from "./coach";
const load = (): Prefs => { try { return { ...PREFS, ...JSON.parse(localStorage.getItem("voice") ?? "{}") }; } catch { return { ...PREFS }; } };
export const voice = $state<{ p: Prefs; mute: boolean }>({ p: load(), mute: false });
export function setVoice(p: Partial<Prefs>) { Object.assign(voice.p, p); try { localStorage.setItem("voice", JSON.stringify(voice.p)); } catch { /* */ } }
const synth: SpeechSynthesis | undefined = (globalThis as any).speechSynthesis;
const ORDER = ["es-co", "es-us", "es-419", "es-mx"];
function pickVoice() { const v = (synth?.getVoices() ?? []).filter(x => /^es\b/i.test(x.lang)), k = (x: SpeechSynthesisVoice) => { const i = ORDER.indexOf(x.lang.toLowerCase().replace("_", "-")); return (i < 0 ? 9 : i) + (x.localService ? 0 : 20); }; return v.sort((a, b) => k(a) - k(b))[0]; }
synth?.getVoices();
let audio: AudioContext | null = null;
function beep() {
  try { audio ??= new AudioContext(); void audio.resume(); const t = audio.currentTime; for (const [i, f] of [660, 880].entries()) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.25, t + i * .18); g.gain.exponentialRampToValueAtTime(.001, t + i * .18 + .16); o.connect(g).connect(audio.destination); o.start(t + i * .18); o.stop(t + i * .18 + .17); } } catch { /* */ }
  navigator.vibrate?.([200, 100, 200]);
}
export function speak(text: string) {
  if (!voice.p.on || voice.mute) return;
  const v = pickVoice();
  if (!synth || !v) return beep();
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 1; u.volume = 1;
  if (synth.speaking && synth.pending) synth.cancel(); // Que no se acumulen avisos viejos.
  synth.speak(u);
}
export const hasVoice = () => !!pickVoice();
