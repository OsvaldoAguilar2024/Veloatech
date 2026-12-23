<script lang="ts">
  import Logo from "./Logo.svelte"; import Install from "./Install.svelte"; import Sponsor from "./Sponsor.svelte";
  import { app, toggle, markLap, finish, startGps, sensors, say, screens, showHeart, showPower } from "./app.svelte"; import { bleSupported, type Slot } from "./ble";
  import { nf } from "./format"; import type { Ctx } from "./fields";
  import Grid from "./Grid.svelte";
  let { ask }: { ask: (t: string, yes: () => void) => void } = $props();
  const L = $derived(app.live), n = $derived(app.now), list = $derived(screens());
  const ctx = $derived<Ctx>({ L: L!, n, ftp: app.user?.ftp ?? 200, kg: app.user?.weight_kg ?? null });
  const slots: [Slot, string][] = [["power", "Potencia"], ["csc", "Cadencia"], ["spd", "Velocidad"], ["hr", "Frec. cardiaca"]];
  let page = $state(0), box = $state<HTMLElement>(), busy = $state<Slot | null>(null);
  $effect(() => { startGps(); });
  async function pair(s: Slot) {
    if (app.sensors[s]) return sensors.disconnect(s);
    if (s === "hr" && !app.user?.heart) return say("Primero autoriza la frecuencia cardiaca en Cuenta, Permisos");
    busy = s;
    try { await sensors.connect(s); if (s === "hr") showHeart(); if (s === "power") showPower(); } catch (e) { if ((e as Error).name !== "NotFoundError") say("No se pudo conectar. Acerca el sensor, muévelo y revisa que otra aplicación no lo esté usando."); }
    busy = null;
  }
  const go = (i: number) => box?.scrollTo({ left: i * box.clientWidth, behavior: "smooth" });
</script>
{#snippet sensorPanel()}
  <h2>Sensores Bluetooth</h2>
  {#if bleSupported()}
    <div class="grid">{#each slots as [s, name]}{@const x = app.sensors[s]}<button class="sensor" class:on={x?.ok} disabled={busy === s} onclick={() => pair(s)}><b>{name}</b><small>{busy === s ? "Conectando" : x ? x.name : "Conectar"}</small></button>{/each}</div>
    <p class="note">Mueve la bicicleta para despertar los sensores. Deben ser Bluetooth: los que solo tienen ANT+ no funcionan.</p>
  {:else}
    <p class="note">Este navegador no se conecta a sensores. En Android usa Chrome. En iPhone abre esta página en la aplicación Bluefy. Sin sensores puedes medir velocidad, distancia y recorrido.</p>
  {/if}
{/snippet}
{#if !L}
  <div class="brand"><Logo /></div>
  {#if app.rides.some(r => !r.synced && !r.rejected)}<button class="pend" onclick={() => (app.view = "history")}>Tienes una salida guardada en el celular, sin subir. Tócala para verla.</button>{/if}
  <Install card />
  <h1>Listo para rodar</h1>
  <div class="card"><b>GPS</b><p class:err={!!app.gpsError}>{app.gpsError || (n.acc == null ? "Buscando señal. Sal a cielo abierto." : n.acc > 35 ? `Señal débil, ±${nf(n.acc)} m` : `Señal lista, ±${nf(n.acc)} m`)}</p>{#if app.gpsError.startsWith("Activa")}<button onclick={startGps}>Activar ubicación</button>{/if}</div>
  {@render sensorPanel()}
  <button class="screens" onclick={() => (app.editing = true)}>Editar mis pantallas ({list.length})</button>
  <button class="pri start" onclick={toggle}>Iniciar salida</button>
  <p class="note">Mantén la pantalla encendida y la aplicación abierta mientras ruedas. Mira la pantalla solo cuando sea seguro.</p>
  <Sponsor />
{:else}
  <div class="status"><span class:on={n.acc != null && n.acc <= 35}>GPS</span>{#each slots as [s, name]}{#if app.sensors[s]}<span class:on={app.sensors[s]?.ok}>{name}</span>{/if}{/each}<span class:on={L.recording}>{!L.recording ? "En pausa" : (n.speed ?? 0) > .8 || (n.power ?? 0) > 0 ? "Grabando" : "Grabando, esperando movimiento"}</span></div>
  {#if app.dimRisk && L.recording}<p class="dim">Este celular puede apagar la pantalla. Quita el ahorro de batería y sube el tiempo de pantalla.</p>{/if}
  <div class="pages" bind:this={box} onscroll={() => { if (box) page = Math.round(box.scrollLeft / box.clientWidth); }}>
    {#each list as x, i}<section>{#if Math.abs(i - page) <= 1}<Grid fields={x.fields} {ctx} track={app.track} active={i === page} />{/if}</section>{/each}
    <section class="scroll">{@render sensorPanel()}<h2>Pantallas</h2><button disabled={L.recording} onclick={() => (app.editing = true)}>Editar mis pantallas</button>{#if L.recording}<p class="note">Pausa la salida para editarlas.</p>{/if}</section>
  </div>
  <div class="pager"><button aria-label="Pantalla anterior" disabled={page === 0} onclick={() => go(page - 1)}>‹</button><span><b>{list[page]?.name ?? "Sensores"}</b> {page + 1}/{list.length + 1}</span><button aria-label="Pantalla siguiente" disabled={page >= list.length} onclick={() => go(page + 1)}>›</button></div>
  <div class="ctl">
    <button class="pri" onclick={toggle}>{L.recording ? "Pausar" : "Seguir"}</button>
    {#if L.recording}<button onclick={markLap}>Vuelta</button>{:else}<button class="bad" onclick={() => ask("¿Terminar y guardar la salida? Si cancelas, sigue en pausa.", finish)}>Terminar</button>{/if}
  </div>
{/if}
<style>
  .dim{margin:0 0 6px;padding:6px 10px;border:1px solid var(--bad);border-radius:8px;font-size:14px}.pend{width:100%;margin-top:8px;border-color:var(--acc);text-align:left}
  .brand{width:min(230px,70%);margin:8px 0 4px}
  .card p{margin:4px 0}.sensor{text-align:left;padding:10px 14px;overflow:hidden}.sensor small{display:block;font-weight:400;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.on{border-color:var(--acc)!important}.sensor.on small,.status .on{color:var(--acc)}
  .start{width:100%;min-height:68px;font-size:22px;margin-top:16px}
  .status{display:flex;flex-wrap:wrap;gap:4px;font-size:13px;margin-bottom:6px}.status span{border:1px solid var(--line);border-radius:99px;padding:2px 9px;color:var(--mut)}
  .pages{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:0;scrollbar-width:none;flex:1;min-height:0}.scroll{overflow-y:auto}section{height:100%;flex:0 0 100%;min-width:0;scroll-snap-align:start;padding:0 1px}
  .pager{display:grid;grid-template-columns:64px 1fr 64px;align-items:center;text-align:center;margin:6px 0}.pager button{font-size:24px;padding:0}.pager span{color:var(--mut)}.pager b{color:var(--ink)}.screens{width:100%}
  .ctl{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ctl button{min-height:64px;font-size:20px}
</style>
