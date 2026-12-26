<script lang="ts">
  import { app, saveScreens, say, screens, START } from "./app.svelte"; import { newLive } from "./engine"; import { DEFAULTS, FIELDS, GROUPS, MAX_FIELDS, MAX_SCREENS, NEEDS, TWIN, lacksNew, withNew, type Ctx, type Screen } from "./fields"; import Grid from "./Grid.svelte"; import { sample } from "./sample";
  let { ask }: { ask: (t: string, yes: () => void) => void } = $props();
  let list = $state<Screen[]>($state.snapshot(screens()) as Screen[]), cur = $state(0), sel = $state(-1), adding = $state(false), picker = $state<HTMLDialogElement>();
  const s = $derived(list[cur]);
  const sel_r = () => (list.some(x => x.fields.some(f => f.startsWith("climb") || f === "path_left")) ? sample : null);
  // Valores de ejemplo para ver cómo queda la pantalla.
  const now = Date.now(), L = Object.assign(newLive("", 0, now - 5025e3), { moving: 4512, dist: 32450, asc: 486, kj: 842, maxS: 15.8, maxP: 612, maxH: 176, p: { n: 4512, sum: 842000 }, lapP: { n: 300, sum: 63900 }, c: { n: 10, sum: 860 }, h: { n: 10, sum: 1480 }, np: { win: [], sum4: 205 ** 4, n: 1 },
    zones: [620, 1310, 1180, 840, 410, 152], laps: [{ s: 1830, m: 12000 }, { s: 1790, m: 12000 }], lapT: 3620, lapD: 24000, slope: [0, 1, 2, 3, 4].map(i => ({ d: i * 20, e: i * 1.1 })), prof: Array.from({ length: 80 }, (_, i) => ({ d: i * 411, e: 2560 + 190 / (1 + Math.exp(-(i - 26) / 5)) - 70 * Math.exp(-(((i - 50) / 8) ** 2)) + i * .7 })) });
  const ctx = $derived<Ctx>({ L, ftp: app.user?.ftp ?? 200, kg: app.user?.weight_kg ?? null, maxHr: app.user?.max_hr ?? 180, r: sel_r(), n: { t: now, speed: 8.9, wheel: false, power: 218, p3: 213, p10: 208, p30: 204, cad: 88, hr: 152, acc: 5, ele: 2764, bat: { level: .78, charging: false, left: 11700 } } });
  const track = Array.from({ length: 60 }, (_, i) => [4.6 + .02 * Math.sin(i / 11), -74 + .0005 * i + .004 * Math.sin(i / 5)] as [number, number]);
  const save = () => { for (const x of list) x.name = x.name.trim() || "Pantalla"; saveScreens($state.snapshot(list) as Screen[]); };
  const swap = (a: number, b: number) => { const f = s.fields; [f[a], f[b]] = [f[b], f[a]]; sel = b; save(); };
  const open = (add: boolean) => { adding = add; picker?.showModal(); };
  function choose(id: string) { if (adding) { s.fields.push(id); sel = s.fields.length - 1; } else s.fields[sel] = id; picker?.close(); save(); }
  function less() { s.fields.splice(sel >= 0 ? sel : s.fields.length - 1, 1); sel = -1; save(); }
  function moveScreen(d: number) { const [x] = list.splice(cur, 1); cur += d; list.splice(cur, 0, x); save(); }
  function create() { list.push({ name: `Pantalla ${list.length + 1}`, fields: ["speed", "dist", "time"] }); cur = list.length - 1; sel = -1; save(); }
</script>
<div class="top"><h1>Mis pantallas</h1><button class="pri" onclick={() => { save(); app.editing = false; }}>Listo</button></div>
<div class="tabs">{#each list as x, i}<button aria-pressed={i === cur} class:on={i === cur} onclick={() => { cur = i; sel = -1; }}>{x.name || "Sin nombre"}</button>{/each}{#if list.length < MAX_SCREENS}<button onclick={create}>+ Nueva</button>{/if}</div>
{#if lacksNew(list)}<button class="twin" onclick={() => { const n = withNew($state.snapshot(list) as Screen[]); if (!n) return say("Ya tienes 10 pantallas. Borra una o dos y vuelve a intentar"); list = n; cur = 0; sel = -1; save(); }}>Agregar las pantallas nuevas con gráficos</button>{/if}
<div class="count"><span>Datos en esta pantalla</span><button aria-label="Quitar un dato" disabled={s.fields.length <= 1} onclick={less}>−</button><b>{s.fields.length}</b><button aria-label="Agregar un dato" disabled={s.fields.length >= MAX_FIELDS} onclick={() => open(true)}>+</button></div>
<div class="prev"><Grid fields={s.fields} {ctx} {track} selected={sel} onpick={i => (sel = sel === i ? -1 : i)} onswap={swap} /></div>
{#if sel >= 0 && FIELDS[s.fields[sel]]}
  <div class="tools"><button class="pri" onclick={() => open(false)}>Cambiar dato</button><button aria-label="Mover antes" disabled={sel === 0} onclick={() => swap(sel, sel - 1)}>▲</button><button aria-label="Mover después" disabled={sel === s.fields.length - 1} onclick={() => swap(sel, sel + 1)}>▼</button><button class="bad" disabled={s.fields.length <= 1} onclick={less}>Quitar</button></div>
  {#if TWIN[s.fields[sel]] && !s.fields.includes(TWIN[s.fields[sel]])}<button class="twin" onclick={() => { s.fields[sel] = TWIN[s.fields[sel]]; save(); }}>{s.fields[sel].endsWith("_g") ? "Verlo como número" : "Verlo como gráfico"}</button>{/if}
{:else}<p class="note">Toca un dato para cambiarlo o arrástralo sobre otro para intercambiarlos. Los valores son de ejemplo.</p>{/if}
<label>Nombre de la pantalla<input bind:value={s.name} maxlength="20" onchange={save}></label>
<div class="row"><button disabled={cur === 0} onclick={() => moveScreen(-1)}>Mover antes</button><button disabled={cur === list.length - 1} onclick={() => moveScreen(1)}>Mover después</button></div>
<div class="row" style="margin-top:8px"><button class="bad" disabled={list.length <= 1} onclick={() => ask(`¿Borrar la pantalla ${s.name}?`, () => { const i = cur; cur = Math.max(0, cur - 1); list.splice(i, 1); sel = -1; save(); })}>Borrar pantalla</button><button onclick={() => ask("¿Volver a las pantallas originales? Se pierden las tuyas.", () => { cur = 0; sel = -1; list = structuredClone(START); save(); })}>Restablecer</button></div>
<dialog bind:this={picker} class="pick"><div class="top"><h2>{adding ? "Agregar dato" : "Cambiar dato"}</h2><button onclick={() => picker?.close()}>Cerrar</button></div>
  {#each GROUPS as g}<h3>{g}</h3>{#each Object.entries(FIELDS).filter(([, f]) => f.group === g) as [id, f]}{@const used = s.fields.includes(id)}<button class="opt" disabled={used} onclick={() => choose(id)}><b>{f.label}{f.unit ? `, ${f.unit}` : ""}</b><small>{used ? "Ya está en esta pantalla" : [f.hint, NEEDS[f.needs]].filter(Boolean).join(". ")}</small></button>{/each}{/each}
</dialog>
<style>
  .twin{width:100%;margin-top:6px}
  .top{display:flex;justify-content:space-between;align-items:center}.top h2{margin:0}
  .tabs{display:flex;gap:6px;overflow-x:auto;padding:6px 2px}.tabs button{flex:none}.tabs .on{border-color:var(--acc);color:var(--acc)}
  .count{display:flex;align-items:center;gap:10px;margin:4px 0 8px}.count span{flex:1}.count button{width:52px;font-size:22px;padding:0}.count b{font-size:22px;min-width:26px;text-align:center}
  .prev{height:min(56vh,500px);height:min(56dvh,500px)}.tools{display:grid;grid-template-columns:1fr 52px 52px auto;gap:6px;margin-top:8px}.tools button{padding:6px 10px}
  .pick{width:min(94vw,480px);max-width:none;max-height:86vh;max-height:86dvh;padding:0 14px 14px}.pick .top{position:sticky;top:0;background:var(--card);padding:10px 0}h3{font-size:15px;color:var(--mut);margin:16px 0 4px}
  .opt{display:block;width:100%;text-align:left;margin:4px 0}.opt small{display:block;font-weight:400;color:var(--mut)}
</style>
