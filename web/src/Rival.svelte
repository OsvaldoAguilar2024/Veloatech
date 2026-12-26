<script lang="ts">
  // Tú contra tu salida anterior: diferencia de tiempo y las dos posiciones en la ruta.
  import type { Ctx } from "./fields"; import { nf } from "./format"; import { spoken } from "./coach";
  let { r }: { r: Ctx["r"] } = $props();
  const x = $derived(r?.rival ?? null), T = $derived(Math.max(r?.path.total ?? 1, 1)), up = $derived((x?.diff ?? 0) >= 3), down = $derived((x?.diff ?? 0) <= -3), gap = $derived(x ? Math.abs(x.me - x.him) : 0);
</script>
{#if !r?.path.tm}<p class="msg"><b>Sin rival</b>Abre una salida tuya en Salidas y toca «Correr contra esta salida»</p>
{:else if !x}<p class="msg"><b>Esperando la ruta</b>La comparación empieza cuando pases por el recorrido de esa salida</p>
{:else}<div class="v" class:up class:down>
  <p>{up ? "Vas adelante" : down ? "Vas atrás" : "Van iguales"}</p><strong>{up || down ? spoken(Math.abs(x.diff)) : "0 segundos"}</strong><p>{nf(gap)} m de diferencia</p>
  <div class="bar" role="img" aria-label="Tú en el km {nf(x.me / 1000, 1)}, tu salida anterior en el km {nf(x.him / 1000, 1)}, de {nf(T / 1000, 1)}"><i class="him" style="left:{x.him / T * 100}%"></i><i class="me" style="left:{x.me / T * 100}%"></i></div>
  <p class="k"><span><i class="me"></i>Tú</span><span><i class="him"></i>Antes</span></p></div>{/if}
<style>
  .v{width:100%;padding:4px 10px;display:grid;gap:4px;text-align:center}p{margin:0;font-size:16px;color:var(--mut)}strong{font-size:min(46px,11.5cqw);line-height:1.05;letter-spacing:-.02em}.up strong{color:light-dark(#1d6b31,#7fdc9b)}.down strong{color:light-dark(#b3251d,#ff9d93)}
  .bar{position:relative;height:10px;border-radius:5px;background:var(--line);margin:14px 12px 8px}.bar i{position:absolute;top:50%;translate:-50% -50%}i{display:inline-block;border-radius:50%;border:3px solid var(--card)}.me{width:26px;height:26px;background:var(--btn)}.him{width:22px;height:22px;background:light-dark(#6b7a86,#a5b5c0)}
  .k{display:flex;justify-content:center;gap:20px;font-size:14px}.k span{display:flex;align-items:center;gap:5px}.k i{width:16px;height:16px;border-width:0}.msg{margin:auto;max-width:32ch;text-align:center}.msg b{display:block;color:var(--ink);font-size:18px}
@supports not (width:1cqw){strong{font-size:min(46px,11.5vw)}}</style>
