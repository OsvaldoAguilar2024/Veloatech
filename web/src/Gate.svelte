<script lang="ts">
  // Pide instalar la app cada vez que se abre desde el navegador. No sale en una rodada ni en un computador.
  import { app, fromIcon, install, installed } from "./app.svelte"; import { crew } from "./crew.svelte"; import { APP } from "./brand"; import { here, inChrome, ios } from "./device"; import Steps from "./Steps.svelte";
  let { force = false, done }: { force?: boolean; done: () => void } = $props();
  let ready = $state(false), steps = $state(false), stuck = $state(false), busy = $state(false);
  // Un momento para que Chrome ofrezca el botón y para saber si hay una salida abierta.
  $effect(() => { const t = setTimeout(() => (ready = true), 1200); return () => clearTimeout(t); });
  // En iPhone el ícono guarda sus datos aparte: primero deben subir las salidas pendientes.
  const waiting = $derived(ios && app.rides.some(r => !r.synced && !r.rejected));
  const show = $derived((ready || force) && !fromIcon && (here.ios || here.android) && !app.live && !crew.invite && !waiting && app.user?.policy_ok !== false);
  const has = $derived(installed.yes && !app.canInstall);
  async function now() { busy = true; if ((await install()) !== "accepted") steps = true; busy = false; }
  let box = $state<HTMLDialogElement>();
  $effect(() => { if (show && box && !box.open) box.showModal(); else if (!show && box?.open) box.close(); });
</script>
<dialog bind:this={box} class="gate" aria-labelledby="gt" oncancel={e => e.preventDefault()}>
  <img src="/icon-192.png" width="96" height="96" alt="">
  {#if has}<h1 id="gt" tabindex="-1" autofocus>Ya tienes {APP}</h1><p>Búscala en tu pantalla de inicio y ábrela desde el ícono.</p><img class="ph" src="/icon-192.png" width="60" height="60" alt=""><small>{APP}</small>
  {:else}<h1 id="gt" tabindex="-1" autofocus>Instala {APP} para rodar</h1><p>Queda en tu pantalla de inicio y la abres con un toque, sin buscar el enlace. Es gratis y no pasa por la tienda.</p>
    {#if ios}<p class="tip"><b>¿Ya la instalaste?</b> Cierra esta página y ábrela desde el ícono. El iPhone no nos deja saber si ya lo tienes.</p>{/if}
    {#if here.inApp}<p class="tip"><b>Estás dentro de otra aplicación.</b> {ios ? "Toca el menú de esta ventana y elige Abrir en Safari. Desde ahí la instalas." : "Desde aquí no se puede instalar. Ábrela en Chrome y sigue los pasos."}</p>{#if !ios}<a class="btn" href={inChrome(crew.invite)}>Abrir en Chrome</a>{/if}
    {:else if app.canInstall}<button class="pri" disabled={busy} onclick={now}>{busy ? "Confirma en tu celular" : `Instalar ${APP}`}</button>
    {:else if here.android && !here.chrome}<a class="btn" href={inChrome()}>Abrir en Chrome para instalar</a>
    {:else}<div class="st"><b>Son 20 segundos:</b><Steps /></div>{/if}
    {#if steps && !here.inApp}<div class="st"><b>Si el botón no funcionó, hazlo así:</b><Steps /></div>{/if}{/if}
  {#if stuck}<p class="note">Puedes entrar por esta vez. Te lo pediremos de nuevo la próxima vez que la abras desde el navegador.</p><button onclick={done}>Entrar por esta vez</button>
  {:else}<button class="link" onclick={() => (stuck = true)}>{has ? "No encuentro el ícono" : "No me deja instalarla"}</button>{/if}
</dialog>
<style>
  .gate{position:fixed;inset:0;width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;margin:0;border:0;border-radius:0;padding:max(28px,env(safe-area-inset-top)) max(22px,calc(50vw - 220px)) max(24px,env(safe-area-inset-bottom));background:var(--bg);color:var(--ink);overflow-y:auto;text-align:center}
  .gate[open]{display:flex;flex-direction:column;align-items:center;gap:14px}.gate>img:first-child{border-radius:24px;margin-top:auto}h1:focus{outline:0}h1{font-size:29px;line-height:1.15;margin:4px 0 0}p{margin:0;font-size:18px;max-width:34ch}
  .pri,.btn,.gate>button:not(.link){width:100%;min-height:62px;font-size:20px}.btn{display:grid;place-items:center;border-radius:12px;background:var(--btn);color:var(--onbtn);font-weight:700;text-decoration:none}
  .st{width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:12px 14px;font-size:17px}.tip{text-align:left;border:1px solid var(--acc);border-radius:12px;padding:12px 14px;font-size:17px}.note{font-size:15px}.ph{border-radius:15px;margin-top:8px}small{margin-top:-8px}
  .link,.gate>button:last-child{margin-bottom:auto}
</style>
