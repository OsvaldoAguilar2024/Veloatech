<script lang="ts">
  // Desgaste de los componentes con los kilómetros de las salidas.
  import { app, saveBike, say } from "./app.svelte"; import { SUGGESTED, wear, type Part } from "./bike"; import { nf } from "./format"; import Sponsor from "./Sponsor.svelte";
  let { ask }: { ask: (t: string, yes: () => void) => void } = $props();
  const parts = $derived((app.user?.bike ?? []) as Part[]), rows = $derived(wear(parts, app.rides));
  let edit = $state(-2), f = $state({ name: "", limit: 1000 as number | null, used: 0 as number | null }), busy = $state(false);
  async function put(p: Part[], msg: string) { busy = true; try { await saveBike(p); edit = -2; say(msg); } catch (e) { say((e as Error).message); } busy = false; }
  const copy = () => $state.snapshot(parts) as Part[];
  const open = (i: number) => { const p = parts[i]; edit = i; f = p ? { name: p.name, limit: p.limit, used: Math.round(rows.find(r => r.i === i)!.km) } : { name: "", limit: 1000, used: 0 }; };
  const save = () => { const p = copy(), x = { name: f.name.trim(), limit: Number(f.limit), used: Number(f.used ?? 0), since: Date.now() }; if (edit < 0) p.push(x); else p[edit] = x; return put(p, "Guardado"); };
</script>
<button class="link" onclick={() => (app.bike = false)}>‹ Volver</button>
<h1>Mi bici</h1>
{#if !parts.length && edit === -2}<p>Lleva la cuenta de los kilómetros de cada componente y sabrás cuándo llevarla al taller. Se suman solos con tus salidas.</p>
  <button class="pri full" disabled={busy} onclick={() => put(SUGGESTED.map(([name, limit]) => ({ name, limit, used: 0, since: Date.now() })), "Listo. Ajusta los kilómetros que ya llevan")}>Empezar con los componentes sugeridos</button><button class="full" onclick={() => open(-1)}>Agregar uno por uno</button>{/if}
{#each rows as r (r.i)}
  {#if edit === r.i}{@render form()}{:else}<div class="card" class:due={r.k >= 1} class:near={r.k >= .8 && r.k < 1}>
    <div class="t"><b>{r.name}</b><span>{r.k >= 1 ? "Ya toca" : r.k >= .8 ? "Pronto" : "Bien"}</span></div>
    <div class="b" role="progressbar" aria-label={r.name} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.min(100, Math.round(r.k * 100))}><i style="width:{Math.min(100, r.k * 100)}%"></i></div>
    <p>{nf(r.km)} de {nf(r.limit)} km</p>
    <div class="row"><button disabled={busy} onclick={() => ask(`¿Reiniciar «${r.name}» en 0 km?`, () => { const p = copy(); p[r.i] = { ...p[r.i], used: 0, since: Date.now() }; void put(p, "Reiniciado"); })}>Ya lo hice</button><button onclick={() => open(r.i)}>Editar</button></div></div>{/if}
{/each}
{#if edit === -1}{@render form()}{:else if parts.length && parts.length < 12}<button class="full" onclick={() => open(-1)}>Agregar componente</button>{/if}
{#snippet form()}<form class="card" onsubmit={e => { e.preventDefault(); void save(); }}><label>Componente o tarea<input bind:value={f.name} maxlength="30" required placeholder="Por ejemplo, Cadena"></label><label>Revisar cada (km)<input type="number" inputmode="numeric" min="10" max="50000" required bind:value={f.limit}></label><label>Kilómetros que ya lleva<input type="number" inputmode="numeric" min="0" max="100000" bind:value={f.used}></label>
  <div class="row"><button type="button" onclick={() => (edit = -2)}>Cancelar</button><button class="pri" disabled={busy || !f.name.trim()}>Guardar</button></div>{#if edit >= 0}<button type="button" class="bad full" disabled={busy} onclick={() => { const p = copy(); p.splice(edit, 1); void put(p, "Borrado"); }}>Borrar</button>{/if}</form>{/snippet}
{#if parts.length}<p class="note">Los kilómetros sugeridos son una referencia. El desgaste cambia con el terreno, el clima y el cuidado: confírmalo con tu taller.</p>{/if}
<Sponsor />
<style>.card{margin:8px 0}.t{display:flex;justify-content:space-between;gap:10px}.t span{font-weight:600;color:light-dark(#1d6b31,#7fdc9b)}.near .t span{color:light-dark(#8a5200,#ffc45c)}.due{border-color:var(--bad)}.due .t span{color:var(--bad)}.b{height:12px;border-radius:6px;background:var(--line);overflow:hidden;margin:10px 0 6px}.b i{display:block;height:100%;background:light-dark(#2f8a3f,#5fce7f)}.near .b i{background:#e0a100}.due .b i{background:var(--bad)}.card p{margin:0 0 8px}.full{width:100%;margin-top:8px}</style>
