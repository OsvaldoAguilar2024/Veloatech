<script lang="ts">
  // Strava recibe archivos en su página web, no en su aplicación.
  let { download, enabled }: { download: () => void; enabled: boolean } = $props();
  let open = $state(false), saved = $state(false);
</script>
<div class="card strava">
  {#if !open}
    <button class="pri" onclick={() => (open = true)}>Llevar a Strava</button>
  {:else}
    <b>Llévala a Strava en tres pasos</b>
    {#if !enabled}<p>Esta salida no tiene recorrido GPS, así que Strava no la puede recibir.</p>
    {:else}
      <ol>
        <li><span>Guarda el archivo de la salida.</span><button class:pri={!saved} onclick={() => { download(); saved = true; }}>{saved ? "Guardado. Descargar otra vez" : "Descargar salida"}</button></li>
        <li><span>Abre la página de Strava e inicia sesión.</span><a class="btn" class:pri={saved} href="https://www.strava.com/upload/select" target="_blank" rel="noopener">Abrir Strava</a></li>
        <li><span>Toca <b>Elegir archivo</b>, busca en Descargas el que empieza por <b>salida-</b> y guarda.</span></li>
      </ol>
      <p class="note">Si se abre la aplicación de Strava, vuelve, mantén presionado el botón Abrir Strava y elige abrirlo en una pestaña nueva.</p>
    {/if}
    <button class="link" onclick={() => (open = false)}>Cerrar</button>
  {/if}
</div>
<style>.strava{margin:8px 0}.strava > .pri{width:100%}ol{margin:10px 0;padding-left:22px}li{margin:12px 0}li span{display:block;margin-bottom:8px}li button,.btn{width:100%}.btn{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;border:1px solid var(--line);color:var(--ink);font-weight:600;text-decoration:none}.btn.pri{background:var(--btn);border-color:var(--btn);color:var(--onbtn)}</style>
