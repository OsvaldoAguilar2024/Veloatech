<script lang="ts">
  import { app, loadRide, removeRide, renameRide, say, sync } from "./app.svelte"; import { toGpx, type Ride } from "./engine"; import { day, hms, nf } from "./format";
  import Icon from "./Icon.svelte"; import Field from "./Field.svelte"; import Share from "./Share.svelte"; import Strava from "./Strava.svelte"; import Sponsor from "./Sponsor.svelte"; import Route from "./Route.svelte"; import AltoMaker from "./AltoMaker.svelte"; import Zones from "./Zones.svelte"; import Profile from "./Profile.svelte"; import { addRide, ridePath } from "./paths.svelte";
  let { ask }: { ask: (t: string, yes: () => void) => void } = $props();
  let ride = $state.raw<Ride | null>(null), err = $state(""), editing = $state(false), title = $state(""), busy = $state(false);
  async function rename() { busy = true; try { const t = title.trim(); await renameRide(ride!.client_id, t); ride = { ...ride!, name: t.slice(0, 80) }; editing = false; say("Nombre guardado"); } catch (e) { say((e as Error).message); } busy = false; }
  $effect(() => { const id = app.openRide; ride = null; err = ""; editing = false; if (id) loadRide(id).then(r => { if (app.openRide === id) ride = r; }).catch(e => (err = e.message)); });
  const row = $derived(app.rides.find(r => r.client_id === app.openRide)), track = $derived((ride?.points ?? []).filter(p => p[1] != null).map(p => [p[1], p[2]] as [number, number]));
  const alt = $derived.by(() => { if (!ride || track.length < 2) return null; try { const p = ridePath(ride, 0); return p.e ? p : null; } catch { return null; } });
  async function reuse() { try { await addRide(ride!, app.user!.id); app.openRide = null; app.view = "ride"; scrollTo(0, 0); say("Lista. Ve al comienzo de la ruta y toca Iniciar salida"); } catch (e) { say((e as Error).message); } }
  const week = $derived(app.rides.filter(r => r.started_at > Date.now() - 7 * 864e5));
  async function gpx() {
    const f = new File([toGpx(ride!)], `salida-${new Date(ride!.started_at).toISOString().slice(0, 10)}.gpx`, { type: "application/gpx+xml" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
</script>
{#if app.openRide}
  <button class="link" onclick={() => (app.openRide = null)}>‹ Mis salidas</button>
  {#if err}<p class="err">{err}</p>{:else if !ride}<p>Cargando</p>{:else}{@const s = ride.summary}
    {#if editing}<form class="ren" onsubmit={e => { e.preventDefault(); void rename(); }}><label>Nombre de la salida<input bind:value={title} maxlength="80" required enterkeyhint="done"></label><div class="row"><button type="button" onclick={() => (editing = false)}>Cancelar</button><button class="pri" disabled={busy || !title.trim()}>Guardar</button></div></form>
    {:else}<div class="ttl"><h1>{ride.name}</h1><button aria-label="Cambiar el nombre" onclick={() => { title = ride!.name; editing = true; }}><Icon n="edit" size={20} />Editar</button></div>{/if}<p class="note">{day(ride.started_at)}. {row?.rejected ? `Solo en este celular: ${row.rejected}` : row?.synced ? "Guardada en tu cuenta" : "Guardada en el celular. Subirá cuando haya datos."}</p>
    <Share {ride} {track} ele={alt?.e ?? null} />
    <Strava download={gpx} enabled={track.length > 1} />
    {#if track.length > 1}<div class="route"><Route {track} /></div>{/if}
    <div class="grid" style="margin-top:6px"><Field label="Distancia" value={nf(ride.distance_m / 1000, 1)} unit="km" /><Field label="Tiempo" value={hms(ride.moving_s)} /><Field label="Promedio" value={nf(ride.moving_s ? ride.distance_m / ride.moving_s * 3.6 : null, 1)} unit="km/h" /><Field label="Ascenso" value={nf(ride.ascent_m)} unit="m" />
      {#if s.avg_power != null}<Field label="Potencia media" value={nf(s.avg_power)} unit="W" /><Field label="Normalizada" value={nf(s.np)} unit="W" />{/if}{#if s.avg_cad != null}<Field label="Cadencia media" value={nf(s.avg_cad)} unit="rpm" />{/if}{#if s.avg_hr != null}<Field label="FC promedio" value={nf(s.avg_hr)} unit="ppm" />{/if}</div>
    {#if alt}<h2>Altimetría</h2><div class="alt"><Profile pts={alt.e!.map((e, i) => ({ d: i * alt.step, e }))} climbs={alt.climbs} total={alt.total} done /></div>{#each alt.climbs as c, i}<div class="lap"><span>Subida {i + 1}</span><span>{nf((c.b - c.a) / 1000, 1)} km al {nf(100 * c.gain / (c.b - c.a), 1)} %</span><span>{nf(c.gain)} m</span></div>{/each}{#if alt.climbs.length && row?.synced}<AltoMaker path={alt} />{/if}{/if}
    {#if track.length > 1 && ride.distance_m >= 200}<button class="again" onclick={reuse}>Correr contra esta salida</button><p class="note">Carga este recorrido como ruta y te muestra si vas adelante o atrás de este tiempo.</p>{/if}
    {#if s.zones?.length}<h2>Zonas de potencia</h2><Zones zones={s.zones} />{/if}
    {#if s.laps?.length}<h2>Vueltas</h2>{#each s.laps as l, i}<div class="lap"><span>{i + 1}</span><span>{nf(l.m / 1000, 2)} km</span><span>{hms(l.s)}</span></div>{/each}{/if}
    {#if ride.gap_s >= 30}<p class="note">Hubo {hms(ride.gap_s)} sin señal o con la pantalla apagada. Ese tramo se calculó en línea recta.</p>{/if}
    <Sponsor />
    <div class="row"><button onclick={gpx}>Descargar GPX</button><button class="bad" onclick={() => ask("¿Borrar esta salida para siempre?", () => removeRide(app.openRide!).catch(e => say(e.message)))}>Borrar</button></div>
  {/if}
{:else}
  <h1>Mis salidas</h1>
  {#if !app.rides.length}<p>Aún no tienes salidas. Cuando termines la primera, aparecerá aquí y podrás llevarla a Strava.</p><button class="pri" onclick={() => (app.view = "ride")}>Ir a rodar</button>
  {:else}
    <div class="grid"><Field label="Últimos 7 días" value={nf(week.reduce((a, r) => a + r.distance_m, 0) / 1000)} unit="km" /><Field label="Salidas" value={nf(week.length)} /></div>
    <Sponsor />
    {#each app.rides as r (r.client_id)}<button class="ride" onclick={() => (app.openRide = r.client_id)}><span><b>{r.name}</b><small>{day(r.started_at)}</small></span><span class="r"><b>{nf(r.distance_m / 1000, 1)} km</b><small>{hms(r.moving_s)}{r.synced ? "" : ", sin subir"}</small></span></button>{/each}
    {#if app.rides.some(r => !r.synced)}<button onclick={() => sync()}>Subir ahora</button>{/if}
  {/if}
{/if}
<style>.ttl{display:flex;align-items:center;justify-content:space-between;gap:10px}.ttl h1{min-width:0;overflow-wrap:anywhere}.ttl button{flex:none;display:flex;gap:6px;align-items:center}.ride b{overflow-wrap:anywhere}.r{flex:none}.alt{height:130px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card)}.again{width:100%;margin-top:10px}.route{height:min(52vh,420px);border:1px solid var(--line);border-radius:12px;overflow:hidden}.ride{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;margin:6px 0;padding:12px}.r{text-align:right}small{display:block;font-weight:400;color:var(--mut)}.lap{display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:8px 2px}</style>
