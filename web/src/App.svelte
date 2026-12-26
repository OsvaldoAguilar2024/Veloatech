<script lang="ts">
  import { app, say } from "./app.svelte"; import Auth from "./Auth.svelte"; import Ride from "./Ride.svelte"; import History from "./History.svelte"; import Account from "./Account.svelte"; import Editor from "./Editor.svelte"; import Bike from "./Bike.svelte"; import { update, ver } from "./update.svelte"; import Icon from "./Icon.svelte"; import Renew from "./Renew.svelte"; import { light } from "./light.svelte"; import Flash from "./Flash.svelte"; import Pocket from "./Pocket.svelte"; import Gate from "./Gate.svelte"; import { fromIcon } from "./app.svelte"; import { here } from "./device"; import { APP } from "./brand";
  let dlg = $state<HTMLDialogElement>(), q = $state(""), yes: () => void = () => {}, relog = $state(false), pass = $state(false), again = $state(false);
  const ask = (t: string, fn: () => void) => { q = t; yes = fn; dlg?.showModal(); };
  try { app.dark = JSON.parse(localStorage.getItem("dark") ?? "null"); } catch { /* */ }
  $effect(() => { const c = document.documentElement.classList; c.toggle("dark", app.dark === true); c.toggle("light", app.dark === false); });
  // En la ruta y de día: blanco y negro puros, para leer al sol. Los diálogos van encima de la sombra, así que se atenúan aparte.
  $effect(() => { const r = document.documentElement; r.classList.toggle("day", !!app.live && app.dark === false); r.style.setProperty("--lum", String(app.live ? light.lum / 100 : 1)); });
  const tabs = [["ride", "Rodar", "bike"], ["history", "Salidas", "map"], ["account", "Cuenta", "user"]] as const;
</script>
{#if !app.user || relog}<Auth done={() => (relog = false)} />
{:else}
  <div class="shell" class:live={app.live && !app.editing}>
    {#if ver.old && !app.live && !app.editing}<button class="new" disabled={ver.busy} onclick={() => update().catch(e => say(e.message))}><i aria-hidden="true">!</i><span><b>{ver.busy ? "Actualizando" : `Hay una versión nueva${ver.next ? `: ${ver.next}` : ""}`}</b><small>{ver.busy ? "No cierres la aplicación" : "Toca para actualizar. No pierdes tus salidas."}</small></span></button>{/if}
    {#if pass && !fromIcon && (here.ios || here.android) && !app.live && !app.editing}<button class="ins" onclick={() => { again = true; pass = false; }}><img src="/icon-192.png" width="34" height="34" alt=""><span><b>Instala {APP}</b><small>Te falta el ícono en tu celular</small></span></button>{/if}
    {#if app.expired && !app.live}<button class="warn" onclick={() => (relog = true)}>Tu sesión terminó. Toca para entrar y subir tus salidas.</button>{/if}
    {#if (app.user.policy_ok === false || app.user.terms_ok === false) && !app.live}<Renew />{/if}
    <main>{#if app.editing}<Editor {ask} />{:else if app.bike && !app.live}<Bike {ask} />{:else if app.live || app.view === "ride"}<Ride />{:else if app.view === "history"}<History {ask} />{:else}<Account {ask} />{/if}</main>
    {#if !app.live && !app.editing}<nav>{#each tabs as [v, t, i]}<button class:dot={v === "account" && ver.old} aria-current={app.view === v ? "page" : undefined} onclick={() => { app.view = v; app.bike = false; app.openRide = null; scrollTo(0, 0); }}><Icon n={i} size={26} />{t}</button>{/each}</nav>{/if}
  </div>
  {#if !pass}<Gate force={again} done={() => (pass = true)} />{/if}
{/if}
<Flash />
{#if app.live && app.pocket}<Pocket />{/if}
{#if app.live && light.lum < 100}<div class="shade" style="opacity:{1 - light.lum / 100}"></div>{/if}
{#if app.msg}<div class="toast" role="status">{app.msg}</div>{/if}
<dialog bind:this={dlg}><p>{q}</p><div class="row"><button onclick={() => dlg?.close()}>Cancelar</button><button class="pri" onclick={() => { dlg?.close(); yes(); }}>Sí</button></div></dialog>
<style>.shade{position:fixed;inset:0;background:#000;pointer-events:none;z-index:20}.ins{display:flex;gap:12px;align-items:center;text-align:left;border-color:var(--acc);margin-bottom:8px;padding:8px 14px}.ins img{border-radius:9px}.ins small{display:block;font-weight:400;color:var(--mut)}
  .new{display:flex;gap:12px;align-items:center;text-align:left;border-color:#c62828;margin-bottom:8px;padding:10px 14px}.new i{flex:none;width:34px;height:34px;border-radius:50%;background:#c62828;color:#fff;font:800 22px/34px system-ui;text-align:center}.new small{display:block;font-weight:400;color:var(--mut)}.dot::after{content:"";position:absolute;top:6px;left:calc(50% + 12px);width:10px;height:10px;border-radius:50%;background:#c62828}
  .shell{max-width:520px;margin:0 auto;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) 10px max(8px,env(safe-area-inset-bottom))}
  main{flex:1;display:flex;flex-direction:column;min-width:0}.live{height:100vh;height:100dvh}.live main{min-height:0}
  nav{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--bg);border-top:1px solid var(--line);margin-top:16px;padding-bottom:env(safe-area-inset-bottom)}
  nav button{position:relative;border:0;border-radius:0;background:none;color:var(--mut);display:flex;flex-direction:column;align-items:center;gap:2px;font-size:14px;padding:7px 4px}nav [aria-current]{color:var(--acc)}
  .warn{border-color:var(--bad);margin-bottom:8px}
  .toast{position:fixed;left:50%;translate:-50% 0;top:max(12px,env(safe-area-inset-top));width:min(92vw,480px);background:var(--ink);color:var(--bg);padding:12px 16px;border-radius:12px;z-index:9}
</style>
