<script lang="ts">
  import { app, say, setUser } from "./app.svelte"; import { call } from "./api"; import Auth from "./Auth.svelte"; import Ride from "./Ride.svelte"; import History from "./History.svelte"; import Account from "./Account.svelte"; import Editor from "./Editor.svelte";
  let dlg = $state<HTMLDialogElement>(), q = $state(""), yes: () => void = () => {}, relog = $state(false);
  const ask = (t: string, fn: () => void) => { q = t; yes = fn; dlg?.showModal(); };
  try { app.dark = JSON.parse(localStorage.getItem("dark") ?? "null"); } catch { /* */ }
  $effect(() => { document.documentElement.style.colorScheme = app.dark == null ? "" : app.dark ? "dark" : "light"; });
  const accept = () => call("POST", "me/consents", { kind: "account", granted: true }).then(d => { setUser(d.user); say("Gracias. Quedó registrado"); }).catch(e => say(e.message));
  const tabs = [["ride", "Rodar"], ["history", "Salidas"], ["account", "Cuenta"]] as const;
</script>
{#if !app.user || relog}<Auth done={() => (relog = false)} />
{:else}
  <div class="shell" class:live={app.live && !app.editing}>
    {#if app.expired && !app.live}<button class="warn" onclick={() => (relog = true)}>Tu sesión terminó. Toca para entrar y subir tus salidas.</button>{/if}
    {#if app.user.policy_ok === false && !app.live}<div class="card pol"><p>Actualizamos la <a href="/privacidad/" target="_blank">política de datos</a>. Léela y confirma que la aceptas para seguir usando tu cuenta.</p><button class="pri" onclick={accept}>Acepto la política</button></div>{/if}
    <main>{#if app.editing}<Editor {ask} />{:else if app.live || app.view === "ride"}<Ride {ask} />{:else if app.view === "history"}<History {ask} />{:else}<Account {ask} />{/if}</main>
    {#if !app.live && !app.editing}<nav>{#each tabs as [v, t]}<button aria-current={app.view === v ? "page" : undefined} onclick={() => { app.view = v; app.openRide = null; scrollTo(0, 0); }}>{t}</button>{/each}</nav>{/if}
  </div>
{/if}
{#if app.msg}<div class="toast" role="status">{app.msg}</div>{/if}
<dialog bind:this={dlg}><p>{q}</p><div class="row"><button onclick={() => dlg?.close()}>Cancelar</button><button class="pri" onclick={() => { dlg?.close(); yes(); }}>Sí</button></div></dialog>
<style>.pol{margin-bottom:8px}.pol p{margin:0 0 10px}
  .shell{max-width:520px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) 10px max(8px,env(safe-area-inset-bottom))}
  main{flex:1;display:flex;flex-direction:column;min-width:0}.live{height:100dvh}.live main{min-height:0}
  nav{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--bg);border-top:1px solid var(--line);margin-top:16px;padding-bottom:env(safe-area-inset-bottom)}
  nav button{border:0;background:none;color:var(--mut)}nav [aria-current]{color:var(--acc)}
  .warn{border-color:var(--bad);margin-bottom:8px}
  .toast{position:fixed;left:50%;translate:-50% 0;top:max(12px,env(safe-area-inset-top));width:min(92vw,480px);background:var(--ink);color:var(--bg);padding:12px 16px;border-radius:12px;z-index:9}
</style>
