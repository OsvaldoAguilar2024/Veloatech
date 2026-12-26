/** Aviso de detenido y de arranque. Cálculo puro: recibe si hay movimiento cada segundo y dice qué mostrar. */
export type Halt = { still: number | null; stop: boolean; go: number };
export const newHalt = (): Halt => ({ still: null, stop: false, go: 0 });
export const WAIT = 2500, SHOW = 2500; // quieto antes de avisar; cuánto dura el verde
/** null: no hay GPS ni sensor, así que no se sabe. En un túnel no se dice que está detenido. */
export const moves = (speed: number | null, power: number | null): boolean | null => ((power ?? 0) > 0 || (speed ?? 0) > .8 ? true : speed == null ? null : false);
export function halt(h: Halt, moving: boolean | null, t: number): "stop" | "go" | null {
  if (moving === false) { h.still ??= t; h.go = 0; if (t - h.still >= WAIT) h.stop = true; }
  else { if (h.stop && moving) h.go = t; h.still = null; h.stop = false; }
  return h.stop ? "stop" : h.go && t - h.go < SHOW ? "go" : null;
}
