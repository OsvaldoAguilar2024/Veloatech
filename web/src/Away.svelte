<script lang="ts">
  // Pregunta si se suma lo que se rodó con la grabación en pausa o con la app cerrada.
  import { app, takeAway } from "./app.svelte"; import { hms, nf } from "./format";
</script>
{#if app.away}<div class="aw" role="alert"><b>Faltan {nf(app.away.m / 1000, 1)} km</b><p>Te moviste sin grabar, unos {hms(app.away.s)}. ¿Ibas en la bici?</p>
  <div class="row"><button class="pri" onclick={() => takeAway(true)}>Sí, sumarlos</button><button onclick={() => takeAway(false)}>No</button></div></div>{/if}
<style>.aw{border:2px solid var(--acc);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--card);text-align:left}b{font-size:20px}p{margin:2px 0 8px;font-size:16px}.row{display:grid;grid-template-columns:2fr 1fr;gap:8px;margin:0}button{min-height:56px;font-size:18px;margin:0}</style>
