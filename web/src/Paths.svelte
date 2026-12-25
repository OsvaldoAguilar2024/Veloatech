<script lang="ts">
  // Elegir o cargar la ruta que se va a rodar.
  import { app, say } from "./app.svelte"; import { addFile, isBack, nav, pick, removePath } from "./paths.svelte"; import { hms, nf } from "./format"; import Profile from "./Profile.svelte";
  let input = $state<HTMLInputElement>(), busy = $state(false), more = $state(false);
  const p = $derived(nav.path), pts = $derived(p?.e ? p.e.map((e, i) => ({ d: i * p.step, e })) : []), others = $derived(nav.list.filter(x => x.id !== p?.id && !isBack(x)));
  async function load() { const f = input?.files?.[0]; if (!f) return; busy = true; try { const r = await addFile(f, app.user!.id); say(r.e ? `Ruta lista: ${r.climbs.length} ${r.climbs.length === 1 ? "subida" : "subidas"}` : "Ruta lista. No trae altitud, así que no verás las subidas"); } catch (e) { say((e as Error).message || "No se pudo leer el archivo"); } busy = false; input!.value = ""; }
</script>
<div class="card"><b>Ruta</b>
  {#if p}<p class="nm">{p.name}</p><p>{nf(p.total / 1000, 1)} km{p.e ? `, ${nf(p.up)} m de ascenso` : ", sin altitud"}{p.tm ? `. Tu tiempo: ${hms(p.tm[p.tm.length - 1])}` : ""}</p>
    {#if pts.length}<div class="pf"><Profile {pts} climbs={p.climbs} total={p.total} done /></div>
      {#each p.climbs as c, i}<p class="cl"><b>{i + 1}</b> En el km {nf(c.a / 1000, 1)}: {nf((c.b - c.a) / 1000, 1)} km al {nf(100 * c.gain / (c.b - c.a), 1)} %, {nf(c.gain)} m</p>{:else}<p>Sin subidas largas.</p>{/each}{/if}
  {:else}<p>Carga una ruta y verás cada subida con lo que falta para la cima.</p>{/if}
  <input bind:this={input} type="file" hidden onchange={load} aria-label="Archivo GPX">
  <div class="row"><button disabled={busy} onclick={() => input?.click()}>{busy ? "Leyendo" : p ? "Cargar otra" : "Cargar archivo GPX"}</button>{#if p}<button onclick={() => pick(null)}>Rodar sin ruta</button>{/if}</div>
  {#if others.length}<button class="link" onclick={() => (more = !more)}>{more ? "Ocultar" : `Mis rutas guardadas (${others.length})`}</button>
    {#if more}{#each others as o (o.id)}<div class="o"><button onclick={() => { pick(o); more = false; }}><b>{o.name}</b><small>{nf(o.total / 1000, 1)} km{o.e ? `, ${nf(o.up)} m` : ""}</small></button><button class="bad" aria-label="Borrar {o.name}" onclick={() => removePath(o.id).catch(() => say("No se pudo borrar"))}>Borrar</button></div>{/each}{/if}{/if}
  {#if !p}<p class="note">En Strava, abre la ruta en la página web y elige Exportar GPX. También puedes repetir una salida tuya desde Salidas. Las rutas se guardan solo en este celular.</p>{/if}
</div>
<style>.card{margin:8px 0}.card p{margin:4px 0}.nm{font-weight:700;overflow-wrap:anywhere}.pf{height:96px;margin:6px 0}.cl{font-size:15px}.cl b{color:var(--acc);margin-right:4px}.row{margin-top:8px}.o{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:6px 0}.o button:first-child{text-align:left;overflow:hidden}small{display:block;font-weight:400;color:var(--mut)}</style>
