<script lang="ts">
  // Crear un alto con una subida de esta salida.
  import { say } from "./app.svelte"; import { nf } from "./format"; import { art } from "./altos"; import type { Path } from "./path"; import { build, HOME, LEAD, limits, saveAlto, TAIL } from "./myaltos.svelte"; import Icon from "./Icon.svelte"; import Profile from "./Profile.svelte"; import Route from "./Route.svelte";
  let { path }: { path: Path } = $props();
  let open = $state(false), which = $state(0), name = $state(""), a = $state(0), b = $state(0), busy = $state(false), made = $state("");
  const opts = $derived(path.climbs.map((c, i) => ({ c, i, lim: limits(path, c) })).filter(o => o.lim)), o = $derived(opts.find(x => x.i === which) ?? opts[0]), lim = $derived(o?.lim), S = $derived(path.step);
  const up = (x: number) => Math.ceil(x / S) * S, down = (x: number) => Math.floor(x / S) * S;
  const A0 = $derived(lim ? up(lim.lo + LEAD) : 0), B1 = $derived(lim ? down(lim.hi - TAIL) : 0);
  function choose(i: number) { which = i; const x = opts.find(v => v.i === i) ?? opts[0]; a = Math.max(up(x.lim!.lo + LEAD), up(x.c.a)); b = Math.min(down(x.lim!.hi - TAIL), down(x.c.b)); }
  const hill = $derived(lim && b - a >= 500 ? build(path, a, b, lim) : null), len = $derived(b - a), g = $derived(hill ? 100 * hill.gain / len : 0), ok = $derived(!!hill && hill.gain >= 20 && g >= 2);
  const part = $derived.by(() => { if (!lim || !path.e) return []; const q = []; for (let i = Math.round(lim.lo / S); i <= Math.round(lim.hi / S); i++) q.push({ d: i * S - lim.lo, e: path.e[i] }); return q; });
  const line = $derived.by(() => { const q: [number, number][] = []; for (let i = Math.round(a / S); i <= Math.round(b / S); i++) q.push([path.lat[i], path.lon[i]]); return q; });
  async function save(e: Event) { e.preventDefault(); busy = true; try { made = (await saveAlto({ name: name.trim(), ...hill! })).name; open = false; name = ""; } catch (x) { say((x as Error).message); } busy = false; }
</script>
{#if made}<div class="card"><b>Listo: {made}</b><p class="note">Ya puedes escogerlo al crear un grupo, en Rodar en grupo.</p></div>{/if}
{#if !opts.length}<p class="note">No se puede crear un alto con esta salida: la subida queda a menos de {HOME} m de donde empezaste o terminaste.</p>
{:else if !open}<button class="mk" onclick={() => { open = true; made = ""; choose(opts[0].i); }}><Icon n="peak" />Crear un alto</button><p class="note">Para competir en él con tu grupo.</p>
{:else}<form class="card" onsubmit={save}><b class="t">Crear un alto</b>
  {#if opts.length > 1}<label>Subida<select value={which} onchange={e => choose(Number(e.currentTarget.value))}>{#each opts as x}<option value={x.i}>Subida {x.i + 1}: {nf((x.c.b - x.c.a) / 1000, 1)} km</option>{/each}</select></label>{/if}
  <label>Nombre del alto<input bind:value={name} required maxlength="40" placeholder="Alto de La Cuchilla" enterkeyhint="done"></label>
  <div class="map"><Route track={line} /></div>
  <div class="alt"><Profile pts={part} climbs={hill && lim ? [{ a: a - lim.lo, b: b - lim.lo, gain: hill.gain }] : []} total={lim!.hi - lim!.lo} done /></div>
  <p class="big" aria-live="polite">{nf(len / 1000, 2)}{hill ? ` km al ${nf(g, 1)} %, ${nf(hill.gain)} m` : ' km'}</p>
  <label>Salida<input type="range" min={A0} max={B1} step={S} value={a} oninput={e => { a = Math.min(Number(e.currentTarget.value), b - 500); e.currentTarget.value = String(a); }}></label>
  <label>Meta<input type="range" min={A0} max={B1} step={S} value={b} oninput={e => { b = Math.max(Number(e.currentTarget.value), a + 500); e.currentTarget.value = String(b); }}></label>
  {#if lim!.cut}<p class="note">Quitamos {HOME} m alrededor de donde empezó y terminó tu salida, para no mostrar dónde vives.</p>{/if}
  {#if !ok}<p class="err">Debe ser una subida de al menos 500 m y 2 % de pendiente.</p>{/if}
  <p class="note">Tu grupo verá el nombre y el trazado de la subida. No verá la fecha, tus tiempos ni el resto del recorrido.</p>
  <div class="row"><button type="button" onclick={() => (open = false)}>Cancelar</button><button class="pri" disabled={busy || !ok || !name.trim()}>Guardar {name.trim() ? art(name.trim()) : "el alto"}</button></div></form>{/if}
<style>.mk{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:12px}.t{font-size:19px}.card{margin-top:12px}.map{height:240px;border:1px solid var(--line);border-radius:12px;overflow:hidden}.alt{height:110px;margin-top:8px}.big{font-size:21px;font-weight:700;margin:8px 0}select,input[type=range]{width:100%}input[type=range]{height:44px;padding:0;border:0;accent-color:var(--acc)}.pri{overflow-wrap:anywhere}</style>
