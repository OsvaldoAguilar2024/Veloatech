<script lang="ts">
  import { tick, untrack } from "svelte";
  import Logo from "./Logo.svelte"; import Sponsor from "./Sponsor.svelte";
  import { app, toggle, markLap, finish, startGps, sensors, say, screens, showHeart, showPower, discard, saveScreens, announce, back, newRoute, setPocket } from "./app.svelte"; import { bleSupported, remembered, type Slot } from "./ble";
  import { hms, nf } from "./format"; import { BACK_SCREEN, CREW_SCREEN, PODIUM_SCREEN, RIVAL_SCREEN, climbScreen, lacksNew, withNew, type Ctx, type Screen } from "./fields"; import { isBack, nav } from "./paths.svelte"; import { voice } from "./voice.svelte"; import Voice from "./Voice.svelte"; import Help from "./Help.svelte"; import Away from "./Away.svelte"; import Halt from "./Halt.svelte"; import { freshLum, light, MIN, setDark, setLum } from "./light.svelte"; import Sos from "./Sos.svelte"; import { contact, helpText, waLink } from "./sos"; import { wear } from "./bike"; import Paths from "./Paths.svelte"; import Icon from "./Icon.svelte"; import Crew from "./Crew.svelte"; import { crew } from "./crew.svelte"; import { VERSION } from "./version";
  import Grid from "./Grid.svelte"; import { autoName } from "./engine";
  const L = $derived(app.live), n = $derived(app.now), own = $derived(screens());
  // La pantalla Subida se suma sola cuando la ruta cargada tiene subidas.
  const auto = $derived(!!nav.path?.climbs.length && !own.some(s => s.fields.includes("climb"))), has = (f: string) => own.some(s => s.fields.includes(f));
  const list = $derived([...own, ...(crew.g && !has("crew") && !has("crew_l") ? [CREW_SCREEN] : []), ...(crew.g?.alto && !has("podium") ? [PODIUM_SCREEN] : []), ...(auto ? [climbScreen(!!app.sensors.hr)] : []), ...(nav.path?.tm && !has("rival_g") ? [RIVAL_SCREEN] : []), ...(isBack(nav.path) && !has("trace") ? [BACK_SCREEN] : [])]);
  const ctx = $derived<Ctx>({ L: L!, n, ftp: app.user?.ftp ?? 200, kg: app.user?.weight_kg ?? null, maxHr: app.user?.heart ? app.user?.max_hr : null, r: nav.path ? { path: nav.path, pos: nav.pos, climb: nav.climb >= 0 ? nav.path.climbs[nav.climb] : null, v: nav.v, rival: app.rival } : null });
  const ok = $derived(!app.gpsError && n.acc != null && n.acc <= 35), bars = $derived(!ok ? (n.acc == null ? 0 : 1) : n.acc! <= 6 ? 4 : n.acc! <= 12 ? 3 : 2);
  let route = $state(false), team = $state(false), talk = $state(false), more = $state<HTMLDialogElement>(), help = $state(false), busyBack = $state(false), to = $state(contact()), msg = $state("");
  const worn = $derived(wear(app.user?.bike ?? [], app.rides)[0]), vp = $derived(voice.p);
  $effect(() => { nav.path; newRoute(); });
  const openHelp = () => { msg = helpText(app.here ? { lat: app.here[0], lon: app.here[1], t: app.hereT } : null, n.acc, Date.now()); to = contact(); help = true; };
  async function home() {
    busyBack = true;
    try { await back(); more?.close(); await tick(); const k = list.findIndex(s => s.fields.includes("trace")); if (k >= 0) go(k); }
    catch (e) { say((e as Error).message.startsWith("La ruta es muy corta") ? "Todavía estás muy cerca del inicio" : (e as Error).message); }
    busyBack = false;
  }
  const seen = () => { try { return localStorage.getItem("news-graphs") === "1"; } catch { return false; } };
  let hush = $state(seen());
  const quiet = () => { hush = true; try { localStorage.setItem("news-graphs", "1"); } catch { /* */ } };
  function addNew() { const s = withNew($state.snapshot(own) as Screen[]); if (!s) return say("Ya tienes 10 pantallas. Borra una o dos y vuelve a intentar"); saveScreens(s); quiet(); say("Listo: OATech y Sensores quedaron de primeras"); }
  const slots: [Slot, string][] = [["power", "Potencia"], ["csc", "Cadencia"], ["spd", "Velocidad"], ["hr", "Frec. cardiaca"]];
  let page = $state(0), box = $state<HTMLElement>(), busy = $state<Slot | null>(null);
  $effect(() => { startGps(); });
  $effect(() => { if (L?.id) untrack(freshLum); });
  const sys = matchMedia("(prefers-color-scheme: dark)"), night = $derived(app.dark ?? sys.matches);
  async function pair(s: Slot) {
    if (app.sensors[s]) return sensors.disconnect(s);
    if (s === "hr" && !app.user?.heart) return say("Primero autoriza la frecuencia cardiaca en Cuenta, Permisos");
    busy = s;
    try { await sensors.connect(s); if (s === "hr") showHeart(); if (s === "power") showPower(); } catch (e) { if ((e as Error).name !== "NotFoundError") say("No se pudo conectar. Acerca el sensor, muévelo y revisa que otra aplicación no lo esté usando."); }
    busy = null; mem = remembered();
  }
  // Al empezar una subida se abre su pantalla y al coronar vuelve a la anterior, si la persona no se movió de ahí.
  let was = -1, from = -1;
  $effect(() => { const c = nav.climb, on = !!L?.recording; untrack(() => {
    if (!on || !box || c === was) return;
    const k = list.findIndex(s => s.fields.includes("climb"));
    if (c >= 0) { if (k >= 0 && page !== k) { from = page; go(k); } const x = nav.path!.climbs[c], t = `Empieza la subida ${c + 1} de ${nav.path!.climbs.length}: ${nf((x.b - x.a) / 1000, 1)} kilómetros al ${nf(100 * x.gain / (x.b - x.a))} por ciento.`; announce(t); }
    else if (was >= 0 && nav.pos && !nav.pos.off) { if (from >= 0 && page === k) go(from); from = -1; announce("Terminaste la subida."); }
    was = c;
  }); });
  // Al coronar se abre el podio.
  $effect(() => { if (crew.top && Date.now() - crew.top < 5e3) untrack(() => { const k = list.findIndex(s => s.fields.includes("podium")); if (k >= 0) go(k); }); });
  let end = $state<HTMLDialogElement>(), sure = $state(false), title = $state(""), mem = $state(remembered());
  const close = () => end?.close(), short = $derived(!!L && (L.dist < 500 || L.moving < 120));
  const forget = (s: Slot) => { sensors.forget(s); mem = remembered(); };
  const go = (i: number) => box?.scrollTo({ left: i * box.clientWidth, behavior: "smooth" });
</script>
{#snippet sensorPanel()}
  <h2 class="ic"><Icon n="bt" />Sensores Bluetooth</h2>
  {#if bleSupported()}
    <p class="note sub">Enciende tus sensores para conectarlos</p>
    <div class="grid">{#each slots as [s, name]}{@const x = app.sensors[s]}<button class="sensor" class:on={x?.ok} disabled={busy === s} onclick={() => pair(s)}><span class="ci"><Icon n={s} /></span><span class="tx"><b>{name}</b><small>{x ? x.name : mem[s]?.name || "Desconectado"}</small><span class="pill" class:off={!!x}>{#if busy === s}Conectando{:else if x}{x.ok ? "Desconectar" : "Cancelar"}{:else}<Icon n="plus" size={16} />{mem[s] ? "Activar" : "Conectar"}{/if}</span></span></button>{/each}</div>
    {#if slots.some(([s]) => mem[s] && !app.sensors[s])}<p class="note">Ya conocemos tus sensores: toca uno y confirma. {#each slots.filter(([s]) => mem[s] && !app.sensors[s]) as [s, name]}<button class="link" onclick={() => forget(s)}>Cambiar {name.toLowerCase()}</button> {/each}</p>{/if}
    <p class="tip"><Icon n="tip" />Mueve la bicicleta para despertar los sensores. Deben ser Bluetooth: los que solo tienen ANT+ no funcionan.</p>
  {:else}
    <p class="note">Este navegador no se conecta a sensores. En Android usa Chrome. En iPhone abre esta página en la aplicación Bluefy. Sin sensores puedes medir velocidad, distancia y recorrido.</p>
  {/if}
{/snippet}
{#if !L}
  <header><div class="brand"><Logo /></div><button class="av" aria-label="Mi cuenta" onclick={() => (app.view = "account")}>{(app.user?.name ?? "").trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase() || "?"}</button></header>
  {#if app.rides.some(r => !r.synced && !r.rejected)}<button class="pend" onclick={() => (app.view = "history")}>Tienes una salida guardada en el celular, sin subir. Tócala para verla.</button>{/if}
  <Crew invite />
  {#if !hush && lacksNew(own)}<div class="card news"><b>Hay pantallas nuevas con gráficos</b><p>Tacómetro de velocidad, montaña del ascenso y zonas de FC por colores. Las tuyas no se borran.</p><div class="row"><button class="pri" onclick={addNew}>Agregarlas</button><button onclick={quiet}>Ahora no</button></div></div>{/if}
  <div class="hd"><h1>Listo para rodar</h1><button class="pri" aria-label="Iniciar salida" onclick={toggle}><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l16 9-16 9z" fill="currentColor" /></svg>Iniciar<span>&nbsp;salida</span></button></div>
  <p class="note sub">{ok ? "Todo preparado para tu salida" : "Ya casi: falta la señal del GPS"}</p>
  <div class="card gps" class:ok>
    <div class="gp"><span class="ci"><Icon n="gps" size={26} /></span><div><b>GPS</b><p class:err={!!app.gpsError}>{app.gpsError || (n.acc == null ? "Buscando señal. Sal a cielo abierto." : `${ok ? "Señal lista" : "Señal débil"}, ±${nf(n.acc)} m`)}{#if !app.gpsError && n.acc != null}<span class="bars" aria-hidden="true">{#each [5, 8, 11, 15] as h, i}<i class:f={i < bars} style="height:{h}px"></i>{/each}</span>{/if}</p></div>
      {#if app.gpsError.startsWith("Activa")}<button onclick={startGps}>Activar</button>{:else if n.acc != null}<span class="chip">{n.acc <= 12 ? "Precisión alta" : n.acc <= 35 ? "Precisión media" : "Precisión baja"}</span>{/if}</div>
    <div class="rt"><Icon n="pin" /><span>{nav.path ? nav.path.name : "Salida libre"}</span><button class="link" aria-expanded={route} onclick={() => (route = !route)}>{route ? "Ocultar" : nav.path ? "Ver ruta" : "Cargar ruta"}</button></div>
  </div>
  <div hidden={!route}><Paths /></div>
  <button class="edit crew" class:onn={!!crew.g} aria-expanded={team} onclick={() => (team = !team)}><Icon n="crew" size={28} /><span><b>{crew.g ? crew.g.name : "Rodar en grupo"}</b><small>{crew.g ? (crew.g.members.length === 1 ? "Solo estás tú. Invita a tus compañeros" : `${crew.g.members.length} ciclistas en el grupo`) : "Véanse en el mapa y compitan en un alto"}</small></span><Icon n="go" /></button>
  {#if team}<Crew />{/if}
  {@render sensorPanel()}
  <button class="edit" aria-expanded={talk} onclick={() => (talk = !talk)}><Icon n="voice" size={28} /><span><b>Avisos en la ruta</b><small>{vp.on || vp.show ? [vp.km ? (vp.km === 1 ? "Cada km" : `Cada ${vp.km} km`) : "", vp.drink ? `agua ${vp.drink} min` : "", vp.eat ? `comida ${vp.eat} min` : ""].filter(Boolean).join(", ") + (vp.on ? ". Con voz" : ". Sin voz") : "Apagados. Distancia, agua y comida"}</small></span><Icon n="go" /></button>
  {#if talk}<Voice />{/if}
  <button class="edit" class:wrn={worn && worn.k >= 1} onclick={() => { app.bike = true; scrollTo(0, 0); }}><Icon n="tool" size={28} /><span><b>Mi bici</b><small>{!worn ? "Lleva el desgaste de cadena, llantas y frenos" : worn.k >= 1 ? `Ya toca: ${worn.name.toLowerCase()}` : `Lo próximo: ${worn.name.toLowerCase()}, faltan ${nf(worn.limit - worn.km)} km`}</small></span><Icon n="go" /></button>
  <button class="edit" onclick={() => (app.editing = true)}><Icon n="screen" size={28} /><span><b>Editar mis pantallas ({own.length})</b><small>Elige los datos que ves en la ruta</small></span><Icon n="go" /></button>
  <button class="pri start" onclick={toggle}><b><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l16 9-16 9z" fill="currentColor" /></svg>Iniciar salida</b><small>Empieza a grabar tu recorrido</small></button>
  <p class="tip care"><Icon n="warn" />Mantén la pantalla encendida y la aplicación abierta mientras ruedas. Deja activado el brillo automático de tu celular para verla al sol. Mira la pantalla solo cuando sea seguro.</p>
  <Sponsor />
  <p class="note v">Versión {VERSION}</p>
{:else}
  <div class="status"><span class:on={n.acc != null && n.acc <= 35}>GPS</span>{#each slots as [s, name]}{#if app.sensors[s]}<span class:on={app.sensors[s]?.ok}>{name}</span>{/if}{/each}{#if crew.g}<span class:on={!crew.hide && n.t - crew.ok < 45e3}>{crew.hide ? "Grupo oculto" : "Compartiendo"}</span>{/if}<span class:on={L.recording}>{!L.recording ? "En pausa" : (n.speed ?? 0) > .8 || (n.power ?? 0) > 0 ? "Grabando" : "Grabando, esperando movimiento"}</span></div>
  {#if app.dimRisk && L.recording}<p class="dim">Este celular puede apagar la pantalla. Quita el ahorro de batería y sube el tiempo de pantalla.</p>{/if}
  <Away />
  <div class="pages" bind:this={box} onscroll={() => { if (box) page = Math.round(box.scrollLeft / box.clientWidth); }}>
    {#each list as x, i}<section>{#if Math.abs(i - page) <= 1}<Grid fields={x.fields} {ctx} track={app.track} active={i === page} />{/if}</section>{/each}
    <section class="scroll"><h2>Grupo</h2><Crew invite /><Crew />{@render sensorPanel()}<Paths /><h2>Avisos</h2><Voice /><h2>Pantallas</h2><button disabled={L.recording} onclick={() => (app.editing = true)}>Editar mis pantallas</button>{#if L.recording}<p class="note">Pausa la salida para editarlas.</p>{/if}</section>
  </div>
  <div class="pager"><button aria-label="Pantalla anterior" disabled={page === 0} onclick={() => go(page - 1)}>‹</button><span><b>{list[page]?.name ?? "Sensores"}</b> {page + 1}/{list.length + 1}</span><button aria-label="Pantalla siguiente" disabled={page >= list.length} onclick={() => go(page + 1)}>›</button></div>
  <div class="ctl">
    <button class="pri" onclick={toggle}>{L.recording ? "Pausar" : "Seguir"}</button>
    {#if L.recording}<button onclick={markLap}>Vuelta</button>{:else}<button class="bad" onclick={() => { sure = false; title ||= nav.path && !nav.path.id.startsWith("r-") ? nav.path.name : ""; end?.showModal(); }}>Terminar</button>{/if}
    <button class="mo" aria-label="Volver al inicio, ayuda y voz" onclick={() => { help = false; more?.showModal(); }}><Icon n="more" size={30} /></button>
  </div>
  {#if page < list.length}<Halt />{/if}
  <dialog bind:this={more} class="end">
    {#if help}<h2>Pedir ayuda</h2>
      {#if to}<p>Se abre WhatsApp con este mensaje para <b>{to.name}</b>. Tú tocas enviar.</p>{:else}<p>Se abre WhatsApp con este mensaje. Eliges a quién y tocas enviar.</p>{/if}
      <p class="msg">{msg}</p>
      <a class="btn wa" href={waLink(msg, to?.phone)} target="_blank" rel="noopener">Abrir WhatsApp</a>
      <Sos />
      {#if !to}<details><summary>Guardar un contacto de ayuda</summary><Help done={() => (to = contact())} /></details>{/if}
      <p class="note">El mensaje necesita datos móviles. Si no tienes señal de datos, llama.</p>
      <button onclick={() => more?.close()}>Cerrar</button>
    {:else}<h2>Opciones</h2>
      <div class="lum"><span><b>Brillo</b><small>{light.lum === 100 ? "El de tu celular" : `${light.lum} % del de tu celular`}</small></span><button aria-label="Menos brillo" disabled={light.lum <= MIN} onclick={() => setLum(light.lum === 100 ? 90 : light.lum - 10)}>−</button><button aria-label="Más brillo" disabled={light.lum >= 100} onclick={() => setLum(light.lum + 10)}>+</button></div>
      <div class="two"><button aria-pressed={!night} class:pri={!night} onclick={() => setDark(false)}><Icon n="sun" />Día</button><button aria-pressed={night} class:pri={night} onclick={() => setDark(true)}><Icon n="moon" />Noche</button></div>
      <button class="op pk" onclick={() => { more?.close(); setPocket(true); }}><Icon n="pocket" /><span><b>Modo bolsillo</b><small>Pantalla negra y sin toques. Sigue grabando.</small></span></button>
      {#if light.lum === 100}<p class="note">¿Necesitas más brillo? Súbelo en tu celular: una página web no puede.</p>{/if}
      <button class="op bad" onclick={openHelp}><Icon n="sos" size={26} />Pedir ayuda</button>
      <button class="op" disabled={busyBack || isBack(nav.path)} onclick={home}><Icon n="back" size={26} />{isBack(nav.path) ? "Volviendo al inicio" : busyBack ? "Trazando el regreso" : "Volver al inicio"}</button>
      {#if vp.on}<button class="op" aria-pressed={voice.mute} onclick={() => { voice.mute = !voice.mute; if (voice.mute) globalThis.speechSynthesis?.cancel(); }}><Icon n="voice" size={26} />{voice.mute ? "Activar la voz" : "Silenciar la voz"}</button>{/if}
      <button onclick={() => more?.close()}>Cerrar</button>{/if}
  </dialog>
  <dialog bind:this={end} class="end">
    {#if sure}<h2>¿Descartar esta salida?</h2><p>Se borran {nf(L.dist / 1000, 2)} km y {hms(L.moving)}. No se puede recuperar.</p>
      <button class="bad" onclick={() => { title = ""; close(); void discard(); }}>Sí, descartar</button><button onclick={() => (sure = false)}>No, volver</button>
    {:else}<h2>Terminar salida</h2><p>{nf(L.dist / 1000, 2)} km en {hms(L.moving)}.{short ? " Es muy corta: puedes guardarla o descartarla." : ""}</p><Away />
      <label>Nombre<input bind:value={title} maxlength="80" placeholder={autoName(L.start)} enterkeyhint="done" onkeydown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}></label>
      <!-- svelte-ignore a11y_autofocus -->
      <button class="pri" autofocus onclick={() => { const t = title; title = ""; close(); void finish(t); }}>Guardar salida</button><button onclick={close}>Volver, sigue en pausa</button><button class="bad" onclick={() => (sure = true)}>Descartar</button>{/if}
  </dialog>
{/if}
<style>
  .end{width:min(92vw,400px)}.end h2{margin:0}.end button{width:100%;min-height:56px;margin-top:10px}.note .link{padding:0 4px;min-height:0;font-size:inherit;text-decoration:underline}
  .lum{display:grid;grid-template-columns:minmax(0,1fr) 68px 68px;gap:8px;align-items:center;margin-top:10px}.lum button,.two button{margin:0}.lum button{font-size:28px;padding:0}.lum b{font-size:18px}.lum small{display:block;color:var(--mut)}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.two button{display:flex;align-items:center;justify-content:center;gap:8px}
  .dim{margin:0 0 6px;padding:6px 10px;border:1px solid var(--bad);border-radius:8px;font-size:14px}.pend{width:100%;margin-top:8px;border-color:var(--acc);text-align:left}
  header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0 12px;border-bottom:1px solid var(--line);margin-bottom:12px}.brand{width:min(210px,62%)}
  .av{flex:none;width:48px;height:48px;border-radius:50%;padding:0;background:color-mix(in srgb,var(--btn) 14%,var(--card));color:var(--acc)}h1{font-size:27px;margin:4px 0 0}.sub{margin:2px 0 12px;font-size:15px}
  .hd{display:flex;align-items:center;justify-content:space-between;gap:10px}.hd h1{margin:0}.hd button{flex:none;display:flex;align-items:center;padding:8px 14px}.hd svg{margin-right:7px}@media (max-width:389px){.hd h1{font-size:24px}.hd span{display:none}}
  .news{margin-bottom:12px;border-color:var(--acc)}.news p{margin:4px 0 10px}
  .gps{padding:0 14px}.gps.ok{border-color:light-dark(#8fcf9f,#3f8a55);box-shadow:0 3px 12px light-dark(#2f8a3f26,#0000)}.gp{display:flex;align-items:center;gap:12px;padding:14px 0}.gp>div{flex:1;min-width:0}.gp b{font-size:19px}.gp p{margin:0!important;color:var(--mut)}.gp p.err{color:var(--bad)}
  .ci{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:light-dark(#e6ebf0,#26343e);color:light-dark(#40505c,#c3d0da)}.ok .ci,.sensor.on .ci{background:light-dark(#dcf3e2,#1d3f2a);color:light-dark(#22753a,#7fdc9b)}
  .chip{flex:none;border-radius:99px;padding:4px 11px;font-size:14px;font-weight:600;background:light-dark(#e6ebf0,#26343e)}.ok .chip{background:light-dark(#dcf3e2,#1d3f2a);color:light-dark(#1d6632,#8fe3a8)}.bars{display:inline-flex;gap:2px;align-items:flex-end;margin-left:8px;height:15px}.bars i{width:4px;border-radius:1px;background:var(--line)}.bars .f{background:light-dark(#2f9a4a,#5fce7f)}
  .rt{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:4px 0}.rt span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rt button{flex:none}
  .ic{display:flex;align-items:center;gap:8px;margin-bottom:0}
  .tip{display:flex;gap:10px;margin:10px 0;padding:12px;border-radius:12px;font-size:15px;border:1px solid light-dark(#b9d3f5,#2c4a68);background:light-dark(#eaf2fd,#16283a)}.tip :global(svg){color:var(--acc)}.care{border-color:light-dark(#f0cf8e,#6a5220);background:light-dark(#fef6e6,#2e2512)}.care :global(svg){color:light-dark(#b86a00,#ffc45c)}
  .edit{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:14px;border-radius:12px;margin-top:6px}.edit span{flex:1;min-width:0}.edit b{font-size:17px}.crew{margin-top:8px}.onn{border-color:var(--acc)}.edit small,.start small{display:block;font-weight:400}.edit small{color:var(--mut)}.v{text-align:center}
  .card p{margin:4px 0}.sensor{display:flex;gap:10px;align-items:flex-start;text-align:left;padding:12px 10px;overflow:hidden;border-radius:12px}.tx{min-width:0;flex:1}.pill{display:inline-flex;align-items:center;gap:4px;margin-top:8px;padding:5px 10px;border-radius:8px;font-size:14px;background:var(--btn);color:var(--onbtn)}.pill.off{background:none;border:1px solid var(--line);color:var(--ink);padding:4px 9px}.sensor small{display:block;font-weight:400;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.on{border-color:var(--acc)!important}.sensor.on small,.status .on{color:var(--acc)}
  @media (max-width:389px){.sensor{padding:10px 8px;gap:8px}.sensor .ci{width:34px;height:34px}.sensor .ci :global(svg){width:19px}.sensor b{font-size:15px}.pill{padding:5px 8px;font-size:13px}.sensor small{font-size:12.500px}.gp{flex-wrap:wrap}.chip{margin-left:56px}.gp>div{flex-basis:70%}}
  .start{width:100%;min-height:84px;margin-top:12px;border-radius:14px}.start b{display:flex;justify-content:center;align-items:center;gap:10px;font-size:22px}
  .status{display:flex;flex-wrap:wrap;gap:4px;font-size:13px;margin-bottom:6px}.status span{border:1px solid var(--line);border-radius:99px;padding:2px 9px;color:var(--mut)}
  .pages{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:0;scrollbar-width:none;flex:1;min-height:0}.scroll{overflow-y:auto}section{height:100%;flex:0 0 100%;min-width:0;scroll-snap-align:start;padding:0 1px}
  .pager{display:grid;grid-template-columns:64px 1fr 64px;align-items:center;text-align:center;margin:6px 0}.pager button{font-size:24px;padding:0}.pager span{color:var(--mut)}.pager b{color:var(--ink)}
  .ctl{display:grid;grid-template-columns:1fr 1fr 64px;gap:8px}.ctl button{min-height:64px;font-size:20px}.mo{display:grid;place-items:center;padding:0}.mo :global(path){stroke-width:3.500}.op{display:flex;align-items:center;gap:12px;justify-content:flex-start;padding:0 18px}.msg{border:1px solid var(--line);border-radius:10px;padding:10px;overflow-wrap:anywhere;font-size:15px}.btn{display:grid;place-items:center;min-height:56px;margin-top:10px;border:1px solid var(--line);border-radius:12px;font-weight:600;text-decoration:none;color:var(--ink);text-align:center}.wa{background:#0b6b45;border-color:#0b6b45;color:#fff}.wrn{border-color:var(--bad)}.wrn small{color:var(--bad)!important}
@supports not (color:color-mix(in srgb,red,blue)){.av{background:var(--card)}}.pk small{display:block;color:var(--mut);font-weight:400;font-size:15px}.pk{text-align:left;padding-block:12px;line-height:1.3}</style>
