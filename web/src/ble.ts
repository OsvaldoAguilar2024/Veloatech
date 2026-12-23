/** Lectura de sensores Bluetooth con los perfiles estándar (CPS, CSC y pulso). */
export type Rev = { revs: number; time: number; res: number; bits: 16 | 32 };
export type Packet = { power?: number; hr?: number; crank?: Rev; wheel?: Rev };

export function parsePower(v: DataView): Packet {
  const f = v.getUint16(0, true), o: Packet = { power: Math.max(0, v.getInt16(2, true)) };
  let i = 4;
  if (f & 1) i += 1;
  if (f & 4) i += 2;
  if (f & 16) { o.wheel = { revs: v.getUint32(i, true), time: v.getUint16(i + 4, true), res: 2048, bits: 32 }; i += 6; }
  if (f & 32) o.crank = { revs: v.getUint16(i, true), time: v.getUint16(i + 2, true), res: 1024, bits: 16 };
  return o;
}
export function parseCsc(v: DataView): Packet {
  const f = v.getUint8(0), o: Packet = {};
  let i = 1;
  if (f & 1) { o.wheel = { revs: v.getUint32(i, true), time: v.getUint16(i + 4, true), res: 1024, bits: 32 }; i += 6; }
  if (f & 2) o.crank = { revs: v.getUint16(i, true), time: v.getUint16(i + 2, true), res: 1024, bits: 16 };
  return o;
}
export const parseHr = (v: DataView): Packet => ({ hr: v.getUint8(0) & 1 ? v.getUint16(1, true) : v.getUint8(1) });

/** Vueltas por minuto entre dos avisos; null si no hay evento nuevo o el dato no es creíble. */
export function rpm(a: Rev, b: Rev): number | null {
  const dt = ((b.time - a.time + 65536) % 65536) / b.res;
  const dr = b.bits === 32 ? (b.revs - a.revs) >>> 0 : (b.revs - a.revs + 65536) % 65536;
  if (dt <= 0) return null;
  const v = (dr / dt) * 60;
  return v < 1500 ? v : null;
}

export type Slot = "power" | "csc" | "spd" | "hr";
export type Key = "power" | "hr" | "cadCsc" | "cadPower" | "wheel";
const PROFILE: Record<Slot, [string, string, (v: DataView) => Packet]> = {
  power: ["cycling_power", "cycling_power_measurement", parsePower],
  csc: ["cycling_speed_and_cadence", "csc_measurement", parseCsc],
  spd: ["cycling_speed_and_cadence", "csc_measurement", parseCsc],
  hr: ["heart_rate", "heart_rate_measurement", parseHr],
};
export const bleSupported = () => "bluetooth" in navigator;

type Memory = Partial<Record<Slot, { id: string; name: string }>>;
/** Sensores ya usados en este celular. */
export const remembered = (): Memory => { try { return JSON.parse(localStorage.getItem("sensors") ?? "{}") ?? {}; } catch { return {}; } };
const store = (m: Memory) => { try { localStorage.setItem("sensors", JSON.stringify(m)); } catch { /* */ } };

export class Sensors {
  private prev: Record<string, { rev: Rev; at: number }> = {};
  private live: Partial<Record<Slot, { dev: any; stop: boolean }>> = {};
  private known: Partial<Record<Slot, any>> = {};
  constructor(private put: (k: Key, v: number) => void, private wheelMm: () => number, private status: (s: Slot, t: string | null, ok: boolean) => void) {}

  feed(slot: Slot, p: Packet, now = Date.now()) {
    if (p.power != null) this.put("power", p.power);
    if (p.hr) this.put("hr", p.hr);
    for (const kind of ["crank", "wheel"] as const) {
      const rev = p[kind];
      if (!rev) continue;
      const id = slot + kind, old = this.prev[id], v = old ? rpm(old.rev, rev) : null;
      const key: Key = kind === "wheel" ? "wheel" : slot === "power" ? "cadPower" : "cadCsc";
      if (v != null) this.put(key, kind === "wheel" ? (v / 60) * this.wheelMm() / 1000 : v);
      else if (old && now - old.at > 2500) this.put(key, 0); // Sin vueltas nuevas: está quieto.
      const fresh = !old || old.rev.time !== rev.time || old.rev.revs !== rev.revs;
      this.prev[id] = { rev, at: fresh ? now : old.at };
    }
  }

  /** Abre el selector del navegador. Si ya conocemos el sensor, solo lo muestra a él. */
  async connect(slot: Slot) {
    const bt = (navigator as any).bluetooth, svc = PROFILE[slot][0], old = remembered()[slot];
    let dev = this.known[slot]; // Ya autorizado desde que se abrió la app: no hace falta elegirlo otra vez.
    if (dev) try { return await this.use(slot, dev); } catch { delete this.known[slot]; throw new Error("Sin respuesta"); }
    dev = await bt.requestDevice({ filters: [old?.name ? { services: [svc], name: old.name } : { services: [svc] }] });
    await this.use(slot, dev);
  }
  /** Reconecta solo los sensores ya usados, en los navegadores que dejan recordar el permiso. */
  async auto(allowed: (s: Slot) => boolean) {
    const bt = (navigator as any).bluetooth, mem = remembered();
    if (!bt?.getDevices || !Object.keys(mem).length) return;
    const devs: any[] = await bt.getDevices();
    for (const slot of Object.keys(mem) as Slot[]) {
      const dev = devs.find(d => d.id === mem[slot]!.id);
      if (dev && allowed(slot) && !this.live[slot]) void this.use(slot, dev, true).catch(() => {});
    }
  }
  forget(slot: Slot) { this.disconnect(slot); delete this.known[slot]; const m = remembered(); delete m[slot]; store(m); }
  private async use(slot: Slot, dev: any, wait = false) {
    const [svc, chr, parse] = PROFILE[slot];
    this.disconnect(slot);
    const me = (this.live[slot] = { dev, stop: false }), name = dev.name || "Sensor";
    const link = async () => {
      const g = await dev.gatt.connect();
      const c = await (await g.getPrimaryService(svc)).getCharacteristic(chr);
      c.oncharacteristicvaluechanged = (e: any) => { try { this.feed(slot, parse(e.target.value)); } catch { /* paquete incompleto */ } };
      await c.startNotifications();
      if (me.stop) { dev.gatt.disconnect(); return; }
      this.known[slot] = dev; store({ ...remembered(), [slot]: { id: dev.id, name: dev.name || "" } });
      this.status(slot, name, true);
    };
    const retry = async () => {
      for (let i = 1; !me.stop; i++) {
        this.status(slot, `${name}: reconectando`, false);
        await new Promise(r => setTimeout(r, Math.min(i * 2000, 15000)));
        if (me.stop) return;
        try { await link(); return; } catch { /* sigue intentando */ }
      }
    };
    const lost = () => { if (me.stop) dev.removeEventListener("gattserverdisconnected", lost); else void retry(); };
    dev.addEventListener("gattserverdisconnected", lost);
    if (wait) { // Recordado: espera a que despierte, sin molestar.
      this.status(slot, `${name}: buscando`, false);
      if (dev.watchAdvertisements) await new Promise<void>(ok => { dev.addEventListener("advertisementreceived", () => ok(), { once: true }); dev.watchAdvertisements().catch(() => ok()); });
      if (me.stop) return;
      try { await link(); } catch { void retry(); }
      return;
    }
    try { await link(); } catch (e) { this.disconnect(slot); throw e; }
  }
  disconnect(slot: Slot) {
    const x = this.live[slot];
    if (!x) return;
    x.stop = true; x.dev.gatt?.disconnect(); delete this.live[slot]; this.status(slot, null, false);
  }
}
