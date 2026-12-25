<script lang="ts">
  // Cómo dejar el ícono en la pantalla de inicio, desde Cuenta.
  import { app, fromIcon as inside, install, say } from "./app.svelte"; import { APP } from "./brand"; import Steps from "./Steps.svelte";
  async function now() { if ((await install()) === "accepted") say(`Listo. Busca ${APP} en tu pantalla de inicio`); }
</script>
<h2>Ícono en la pantalla de inicio</h2>
{#if inside}<p>Ya estás usando {APP} desde el ícono.</p>
{:else}{#if app.canInstall}<button class="pri" onclick={now}>Instalar {APP}</button><p class="note">Si no funciona, hazlo a mano:</p>{/if}<Steps />{/if}
