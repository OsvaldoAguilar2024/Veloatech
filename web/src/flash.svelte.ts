/** Fila de avisos grandes: uno a la vez, 4 segundos cada uno; 3 si hay otro esperando. */
import { notice, type Notice } from "./notice";
export const flash = $state<{ now: (Notice & { id: number }) | null }>({ now: null });
const line: Notice[] = []; let t: ReturnType<typeof setTimeout> | undefined, id = 0;
function next() { const n = line.shift(); flash.now = n ? { ...n, id: ++id } : null; t = n ? setTimeout(next, line.length ? 3000 : 4000) : undefined; }
export function show(text: string) { if (line.length > 3) line.shift(); line.push(notice(text)); if (!t) next(); }
