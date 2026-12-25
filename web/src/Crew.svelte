<script lang="ts">
  // Crear, unirse, invitar y salir del grupo.
  import { app, fromIcon, say } from "./app.svelte"; import { ios } from "./device"; import { createCrew, crew, dropInvite, hideMe, joinCrew, kick, leaveCrew, link, peek, setAlto, setRace } from "./crew.svelte"; import { agoText, color, initials, readCode, type Mate } from "./crew"; import { waLink } from "./sos"; import { ALTOS, altoOf } from "./altos"; import Podium from "./Podium.svelte"; import SharePodium from "./SharePodium.svelte";
  let { invite = false }: { invite?: boolean } = $props();
  let name = $state(""), code = $state(""), busy = $state(false), out = $state(false), kicking = $state<number | null>(null), info = $state<Awaited<ReturnType<typeof peek>> | null>(null), bad = $state(""), alto = $state(""), race = $state(false), pick = $state<string | null>(null);
  const g = $derived(crew.g), mine = $derived(g?.members.find(m => m.me)), won = $derived(!!g?.members.some(m => m.at != null)), hill = $derived(altoOf(g?.alto)), asked = $derived(altoOf(info?.alto)), until = $derived(g ? new Date(g.expires).toLocaleString("es-CO", { weekday: "long", hour: "numeric", minute: "2-digit" }) : "");
  const text = $derived(g ? `Rueda conmigo en VelOAtech. Grupo "${g.name}": abre este enlace y toca Unirme. ${link(g.code)}\n\n¿Tienes iPhone y ya la instalaste? Ábrela desde el ícono, toca Rodar en grupo y escribe el código ${g.code}` : "");
  async function run(fn: () => Promise<unknown>) { busy = true; try { await fn(); } catch (e) { say((e as Error).message); } busy = false; }
  $effect(() => { const c = crew.invite; info = null; bad = ""; if (invite && c) peek(c).then(x => { if (x.joined) dropInvite(); else info = x; }).catch(e => (bad = (e as Error).message)); });
  const join = (c: string) => run(async () => { await joinCrew(c, race); race = false; say(`Ya estás en el grupo ${crew.g?.name}`); });
  const enter = () => { const c = readCode(code); if (!c) return say("Revisa el código: son 8 letras y números"); crew.invite = c; code = ""; scrollTo({ top: 0, behavior: "smooth" }); };
  const copy = () => navigator.clipboard.writeText(link(g!.code)).then(() => say("Enlace copiado")).catch(() => say(`El código es ${g!.code}`));
  const st = (m: Mate) => (m.state === "on" ? (m.ago != null && m.ago > 60 ? `Última señal ${agoText(m.ago)}` : "En ruta") : m.state === "hide" ? "No comparte su ubicación" : m.state === "done" ? "Terminó" : "Aún no arranca");
</script>
{#snippet terms()}<p class="note">Mientras grabas una salida, el grupo ve tu nombre, la inicial de tu apellido y tu ubicación. Al terminar, tu ubicación se borra. Puedes ocultarla o salirte cuando quieras.</p>{/snippet}
{#snippet choose(v: string, set: (x: string) => void)}<label>Competir en un alto (opcional)<select value={v} onchange={e => set(e.currentTarget.value)}><option value="">Sin competencia</option>{#each ALTOS as a}<option value={a.id}>{a.name}</option>{/each}</select></label>{#if altoOf(v)}<p class="note">{altoOf(v)!.from}. La copa es para quien llegue primero.</p>{/if}{/snippet}
{#snippet compete()}<label class="check"><input type="checkbox" bind:checked={race}>Quiero competir</label><p class="note">El grupo verá a qué hora llegaste a la cima, tu tiempo de subida y tu puesto. Pueden compartir la imagen del podio con tu nombre. Se borra con el grupo, y te puedes retirar cuando quieras.</p>
  <p class="note">Es una vía abierta: respeta las normas de tránsito y rueda por tu derecha.</p>{/snippet}
{#if invite}
  {#if crew.invite}<div class="card inv">{#if info}<b>{info.by} te invita a rodar en grupo</b><p class="nm">{info.name}</p>{#if ios && !fromIcon}<p class="ph"><b>¿Ya tienes el ícono?</b> No te unas desde aquí: ábrela desde el ícono, toca <b>Rodar en grupo</b> y escribe el código <span class="code">{crew.invite}</span></p>{/if}<p>{info.n === 1 ? "Va 1 ciclista" : `Van ${info.n} ciclistas`}</p>{@render terms()}{#if asked}<p><b>Compiten en {asked.art}</b></p>{@render compete()}{/if}{#if g}<p class="note">Al unirte sales de «{g.name}».</p>{/if}<div class="row"><button class="pri" disabled={busy} onclick={() => join(crew.invite!)}>Unirme y compartir</button><button onclick={dropInvite}>Ahora no</button></div>
    {:else if bad}<b>No pudimos abrir la invitación</b><p>{bad}</p><button onclick={dropInvite}>Cerrar</button>{:else}<p>Abriendo la invitación</p>{/if}</div>{/if}
{:else if g}<div class="card">
    <b class="nm">{g.name}</b><p class="note">Código <span class="code">{g.code}</span>. Vence el {until}</p>
    <div class="row"><a class="btn wa" href={waLink(text)} target="_blank" rel="noopener">Invitar por WhatsApp</a><button onclick={copy}>Copiar enlace</button></div>
    {#if hill}<div class="hill"><Podium card />{#if won}<SharePodium />{/if}
        {#if pick == null}<label class="check"><input type="checkbox" checked={!!mine?.race} disabled={busy} onchange={e => { const on = e.currentTarget.checked; void run(() => setRace(on)); }}>Compito en {hill.art}</label><p class="note">{mine?.race ? "El grupo ve tu hora de llegada, tu tiempo y tu puesto, y puede compartir el podio con tu nombre. Si te retiras, se borran." : "Si compites, el grupo verá tu hora de llegada, tu tiempo y tu puesto, y podrá compartir el podio con tu nombre."}</p>{/if}</div>{/if}
    {#if g.mine}{#if pick == null}<button class="link" onclick={() => { pick = g.alto ?? ""; race = false; }}>{hill ? "Cambiar o quitar el alto" : "Competir en un alto"}</button>
      {:else}<div class="hill">{@render choose(pick, x => (pick = x))}{#if pick && pick !== g.alto}{@render compete()}{/if}{#if hill && pick !== g.alto}<p class="note">Se borran los tiempos de {hill.name} y cada quien decide de nuevo si compite.</p>{/if}<div class="row"><button class="pri" disabled={busy || pick === (g.alto ?? "")} onclick={() => run(async () => { await setAlto(pick!, race); pick = null; race = false; })}>Guardar</button><button onclick={() => (pick = null)}>Volver</button></div></div>{/if}{/if}
    <ul>{#each g.members as m (m.id)}<li><i style="background:{m.me ? 'var(--btn)' : color(m.id)}" class:dim={m.state !== "on"}>{initials(m.name)}</i><span><b>{m.name}{m.me ? " (tú)" : ""}</b><small>{st(m)}{m.owner ? ". Organiza" : ""}</small></span>{#if g.mine && !m.me}{#if kicking === m.id}<button class="bad" disabled={busy} onclick={() => run(async () => { await kick(m.id); kicking = null; })}>Sí, sacar</button>{:else}<button class="link" aria-label="Sacar a {m.name}" onclick={() => (kicking = m.id)}>Sacar</button>{/if}{/if}</li>{/each}</ul>
    <label class="check"><input type="checkbox" checked={!crew.hide} onchange={e => hideMe(!e.currentTarget.checked)}>Compartir mi ubicación mientras grabo</label>
    <p class="note">Quien tenga el enlace puede unirse. Compártelo solo con tu grupo.</p>
    {#if out}<p>{g.mine && g.members.length > 1 ? "Si sales, otro ciclista queda como organizador." : "Dejas de ver al grupo y se borra tu ubicación."}</p><div class="row"><button class="bad" disabled={busy} onclick={() => run(async () => { await leaveCrew(); out = false; })}>Salir</button>{#if g.mine && g.members.length > 1}<button class="bad" disabled={busy} onclick={() => run(async () => { await leaveCrew(true); out = false; })}>Cerrar para todos</button>{/if}<button onclick={() => (out = false)}>Volver</button></div>
    {:else}<button class="link" onclick={() => (out = true)}>Salir del grupo</button>{/if}
  </div>
{:else}<div class="card">
    <form onsubmit={e => { e.preventDefault(); void run(() => createCrew(name.trim(), alto, race)); }}><label>Nombre de la rodada<input bind:value={name} required maxlength="40" placeholder="Domingo a Patios" enterkeyhint="done"></label>{@render choose(alto, x => (alto = x))}{#if alto}{@render compete()}{/if}{@render terms()}<button class="pri" disabled={busy || !name.trim()}>Crear grupo y compartir</button></form>
    <p class="note">El grupo dura 24 horas y caben hasta 30 ciclistas. Todos necesitan datos móviles.</p>
    <form class="have" onsubmit={e => { e.preventDefault(); enter(); }}><label>¿Te pasaron un código?<input bind:value={code} required autocapitalize="characters" autocomplete="off" placeholder="8 letras y números"></label><button disabled={busy}>Ver invitación</button></form>
  </div>{/if}
<style>
  .card{margin:6px 0}.card p{margin:6px 0}.inv{border-color:var(--acc);margin-bottom:12px}.nm{font-size:19px;font-weight:700;overflow-wrap:anywhere}.code{font-weight:700;color:var(--ink);letter-spacing:.06em}form .pri{width:100%}
  .btn{display:grid;place-items:center;min-height:48px;border-radius:10px;font-weight:600;text-decoration:none;text-align:center;padding:4px 8px}.wa{background:#0b6b45;color:#fff}
  ul{list-style:none;margin:10px 0;padding:0}li{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--line)}li span{flex:1;min-width:0}li b{overflow-wrap:anywhere}li i{flex:none;width:36px;height:36px;border-radius:50%;color:#fff;font:700 14px/36px system-ui;text-align:center}.dim{opacity:.45}small{display:block;color:var(--mut)}
  .card .ph{border:1px solid var(--acc);border-radius:10px;padding:10px 12px}
  .hill{border-top:1px solid var(--line);margin-top:12px;padding-top:10px}select{width:100%}
  .have{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;border-top:1px solid var(--line);margin-top:10px}.have button{margin-bottom:12px}
</style>
