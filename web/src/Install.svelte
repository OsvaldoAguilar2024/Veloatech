<script lang="ts">
  // Cómo dejar el ícono en la pantalla de inicio. Se oculta si ya se abrió desde el ícono.
  import { app, install, say } from "./app.svelte"; import { APP } from "./brand";
  let { card = false }: { card?: boolean } = $props();
  const read = () => { try { return localStorage.getItem("install-hint") === "0"; } catch { return false; } };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const inside = matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
  let closed = $state(read()), open = $state(false);
  const hide = () => { closed = true; try { localStorage.setItem("install-hint", "0"); } catch { /* */ } };
  async function now() { const r = await install(); if (r === "accepted") { hide(); say(`Listo. Busca ${APP} en tu pantalla de inicio`); } else open = true; }
</script>
{#snippet steps()}
  {#if ios}
    <ol><li>Abre esta página en <b>Safari</b>.</li><li>Toca <b>Compartir</b>, el cuadro con la flecha hacia arriba.</li><li>Baja y toca <b>Agregar a inicio</b>.</li><li>Toca <b>Agregar</b>. La primera vez que abras el ícono, entra de nuevo con tu correo.</li></ol>
  {:else}
    <ol><li>Abre esta página en <b>Chrome</b>.</li><li>Toca los <b>tres puntos</b> <span class="dots" aria-hidden="true">⋮</span> de arriba a la derecha.</li><li>Toca <b>Agregar a la pantalla principal</b>. En algunos celulares dice <b>Instalar aplicación</b>.</li><li>Elige <b>Instalar</b> o <b>Crear acceso directo</b> y confirma.</li><li>Busca el ícono de {APP} y ábrela desde ahí.</li></ol>
  {/if}
{/snippet}
{#if card}
  {#if !inside && !closed}
    <div class="card"><b>Ten {APP} a un toque</b><p>Pon el ícono en tu pantalla de inicio y ábrela como cualquier aplicación. No pasa por la tienda.</p>
      {#if open}{@render steps()}{/if}
      <div class="row">{#if app.canInstall}<button class="pri" onclick={now}>Agregar ícono</button>{:else if !open}<button class="pri" onclick={() => (open = true)}>Ver cómo</button>{/if}<button onclick={hide}>{open ? "Ya lo hice" : "Ahora no"}</button></div></div>
  {/if}
{:else}
  <h2>Ícono en la pantalla de inicio</h2>
  {#if inside}<p>Ya estás usando {APP} desde el ícono.</p>
  {:else}{#if app.canInstall}<button class="pri" onclick={now}>Agregar ícono</button><p class="note">Si no funciona, hazlo a mano:</p>{/if}{@render steps()}{/if}
{/if}
<style>.card{margin:8px 0}.card p{margin:4px 0 10px}ol{margin:8px 0;padding-left:24px}li{margin:6px 0}.dots{font-weight:800;font-size:20px;line-height:1}</style>
