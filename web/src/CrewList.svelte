<script lang="ts">
  // A qué distancia va cada quien. Primero los que están en ruta, del más cercano al más lejano.
  import { app } from "./app.svelte"; import { crew, hist } from "./crew.svelte"; import { agoText, color, gapText, mateGap, initials, OLD } from "./crew"; import { nav } from "./paths.svelte";
  const rows = $derived((crew.g?.members ?? []).filter(m => !m.me).map(m => ({ m, g: m.lat != null && app.here ? mateGap(m, crew.ok, app.here, hist, app.track, nav.path, nav.pos && !nav.pos.off ? nav.pos.d : null) : null })).sort((a, b) => (a.g?.m ?? 1e9) - (b.g?.m ?? 1e9)));
  const lost = $derived(app.now.t - crew.ok > 45e3);
</script>
{#if !crew.g}<p class="msg"><b>Sin grupo</b>Créalo o únete desde la pantalla de inicio</p>
{:else}<div class="l">{#if lost}<p class="lost">Sin conexión. Ves lo último que llegó.</p>{:else if crew.hide}<p class="lost">El grupo no ve tu ubicación</p>{/if}
  {#each rows as { m, g } (m.id)}{@const old = (m.ago ?? 0) > OLD}<p class:old={old || !g}><i style="background:{color(m.id)}">{initials(m.name)}</i><b>{m.name}</b><span>{g ? gapText(g) : m.state === "done" ? "Terminó" : m.state === "hide" ? "Oculto" : "Aún no arranca"}{#if g && old}<small>{agoText(m.ago!)}</small>{/if}</span></p>{:else}<p class="msg">Todavía no se ha unido nadie. Invita desde la última pantalla.</p>{/each}</div>{/if}
<style>
  .l{width:100%;height:100%;overflow-y:auto;text-align:left}p{margin:0;display:flex;align-items:center;gap:9px;padding:5px 0;font-size:18px;border-bottom:1px solid var(--line)}p:last-child{border:0}i{flex:none;width:30px;height:30px;border-radius:50%;color:#fff;font:700 13px/30px system-ui;text-align:center}b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}span{text-align:right;font-weight:700}small{display:block;font-weight:400;font-size:13px;color:var(--mut)}.old i{opacity:.5}.old span{color:var(--mut)}.lost{font-size:14px;color:var(--bad)}.msg{display:block;border:0;margin:auto;max-width:32ch;text-align:center;font-size:16px;color:var(--mut)}.msg b{display:block;color:var(--ink)}
</style>
