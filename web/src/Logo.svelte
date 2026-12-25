<script lang="ts">
  // Los colores cambian solos entre fondo claro y oscuro.
  import { SYMBOL, WORD } from "./logo";
  let { stacked = false }: { stacked?: boolean } = $props();
  const parts = $derived([[stacked ? "translate(322 0)" : "translate(0 14) scale(.63)", SYMBOL], [stacked ? "translate(0 320)" : "translate(415 0)", WORD]] as const);
</script>
<svg viewBox={stacked ? "0 0 1251 527" : "0 0 1666 207"} role="img" aria-label="VelOAtech">{#each parts as [t, p]}<g transform={t}><path class="a" d={p.a} /><path class="b" d={p.b} /><path class="c" d={p.c} /></g>{/each}</svg>
<style>svg{display:block;width:100%;height:auto;fill-rule:evenodd}.a{fill:var(--logo-a)}.b{fill:var(--logo-b)}.c{fill:var(--logo-c)}</style>
