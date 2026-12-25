<script lang="ts">
  import { APP } from "./brand"; import { ios } from "./device";
</script>
  {#if ios}
    <ol><li>Abre esta página en <b>Safari</b>.</li><li>Toca <b>Compartir</b>, el cuadro con la flecha hacia arriba.</li><li>Baja y toca <b>Agregar a inicio</b>.</li><li>Toca <b>Agregar</b>. Si aparece <b>Abrir como app web</b>, déjalo activado. La primera vez que abras el ícono, entra de nuevo con tu correo.</li></ol>
  {:else}
    <ol><li>Abre esta página en <b>Chrome</b>.</li><li>Toca los <b>tres puntos</b> <span class="dots" aria-hidden="true">⋮</span> de arriba a la derecha.</li><li>Toca <b>Agregar a la pantalla principal</b>. En algunos celulares dice <b>Instalar aplicación</b>.</li><li>Elige <b>Instalar</b> y confirma. Si solo aparece <b>Crear acceso directo</b>, también sirve.</li><li>Busca el ícono de {APP} y ábrela desde ahí.</li></ol>
  {/if}
<style>ol{margin:8px 0;padding-left:24px}li{margin:8px 0}.dots{font-weight:800;font-size:20px;line-height:1}</style>
