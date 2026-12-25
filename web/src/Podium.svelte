<script lang="ts">
  // Clasificación del alto: primero los que llegaron, después los que vienen subiendo.
  import { app } from "./app.svelte"; import { crew } from "./crew.svelte"; import { altoOf } from "./altos"; import { along, gapShort, podium, WIDE } from "./podium"; import { hms, nf } from "./format"; import Icon from "./Icon.svelte"; import type { Mate } from "./crew";
  let { card = false }: { card?: boolean } = $props();
  const g = $derived(crew.g), a = $derived(altoOf(g?.alto)), rows = $derived(podium(g?.members ?? []));
  const here = (m: Mate) => (m.me ? app.here : m.lat != null ? [m.lat, m.lon!] : null);
  const rest = $derived((g?.members ?? []).filter(m => m.race && m.at == null).map(m => { const p = here(m), x = a && p ? along(a.pts, p[0], p[1]) : null, left = x && x.off < WIDE && x.d > a!.a && x.d < a!.b ? a!.b - x.d : null; return { m, left }; }).sort((x, y) => (x.left ?? 1e9) - (y.left ?? 1e9)));
  const no = $derived((g?.members ?? []).filter(m => !m.race).length);
</script>
{#if !g || !a}<p class="msg"><b>Sin competencia</b>Crea un grupo y escoge un alto</p>
{:else}<div class="p" class:card>
    <div class="h"><Icon n="peak" size={26} /><div><b>{a.name}</b><small>{rows.length ? `Llegaron ${rows.length} de ${rows.length + rest.length}` : a.from}</small></div></div>
    <div class="l">{#each rows as r (r.m.id)}<div class="r" class:win={r.place === 1} class:me={r.m.me}><i>{#if r.place === 1}<Icon n="cup" size={30} />{:else}{r.place}{/if}</i><span><b>{r.m.me ? "Tú" : r.m.name}</b><small>{r.m.s != null ? `Subió en ${hms(r.m.s)}` : "Sin tiempo de subida"}{#if r.best}<em><Icon n="medal" size={15} />Mejor tiempo</em>{/if}</small></span><strong>{r.place === 1 ? "1.º" : `+${gapShort(r.gap)}`}</strong></div>{/each}
      {#each rest as { m, left } (m.id)}<div class="r wait" class:me={m.me}><i><Icon n="bike" size={24} /></i><span><b>{m.me ? "Tú" : m.name}</b></span><small>{left != null ? `Subiendo, faltan ${left < 1000 ? `${nf(Math.round(left / 10) * 10)} m` : `${nf(left / 1000, 1)} km`}` : m.state === "on" ? "En camino" : m.state === "done" ? "Terminó" : m.state === "hide" ? "Oculto" : "Aún no arranca"}</small></div>{/each}
      {#if !rows.length && !rest.length}<p class="msg">Nadie compite todavía. Actívalo desde el grupo.</p>{/if}
      {#if no && (rows.length || rest.length)}<p class="n">{no === 1 ? "1 ciclista del grupo no compite" : `${no} ciclistas del grupo no compiten`}</p>{/if}</div>
  </div>{/if}
<style>
  .p{width:100%;height:100%;display:flex;flex-direction:column;text-align:left;min-height:0}.p.card{height:auto;border:0;padding:0;background:none}
  .h{display:flex;align-items:center;gap:10px;padding:4px 2px 8px}.h b{font-size:21px;line-height:1.15}small{display:block;color:var(--mut);font-size:14px}.h small{font-size:15px}
  .l{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:5px}.r{display:flex;align-items:center;gap:10px;padding:8px 12px 8px 8px;border-radius:12px;background:light-dark(#eef2f5,#26343e)}
  i{flex:none;width:36px;display:grid;place-items:center;font-style:normal;font-size:26px;font-weight:800}span{flex:1;min-width:0}span b{display:block;font-size:19px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}strong{font-size:25px;font-weight:800;white-space:nowrap}
  .me{background:light-dark(#d5e6fd,#12395f);box-shadow:inset 0 0 0 2px var(--acc)}.win{background:#ffc93c;color:#1b1400}.win small{color:#4a3700}.win.me{box-shadow:inset 0 0 0 3px light-dark(#0a5ad6,#fff)}.win span b{font-size:22px}
  em{display:inline-flex;align-items:center;gap:3px;margin-left:8px;font-style:normal;font-weight:700;color:light-dark(#7a5200,#ffd35c)}.win em{color:#4a2c00}.wait{background:none;border:1px solid var(--line);padding-block:6px}.wait i,.wait small{color:var(--mut)}.wait small{font-size:15px;text-align:right}.n{margin:4px 2px;font-size:14px;color:var(--mut)}
  .msg{margin:auto;max-width:32ch;text-align:center;color:var(--mut)}.msg b{display:block;color:var(--ink)}
</style>
