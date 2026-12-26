<script lang="ts">
  import type { Bat } from "./battery"; import { batColor } from "./battery";
  let { b, left }: { b: Bat | null | undefined; left: string } = $props();
  const p = $derived(b ? Math.round(b.level * 100) : 0), c = $derived(batColor(p));
</script>
<div class="b"><small>Batería{#if b?.charging}<i>cargando</i>{:else if left !== "--"}<i>unas {left} h</i>{:else if b}<i class="c">calculando</i>{/if}</small>
  <div class="bar" role="img" aria-label={b ? `Batería ${p} por ciento` : "Batería sin dato"}><span class="t">{b ? `${p} %` : "--"}</span>
    {#if b}<span class="t f" style="background:{c.bg};color:{c.ink};clip-path:inset(0 {100 - Math.max(p, 3)}% 0 0)">{p} %</span>{/if}</div></div>
<style>
  .b{flex:1;min-height:0;display:flex;align-items:center;gap:12px;padding:3px 10px 3px 4px}small{flex:none;text-align:left;font-size:15px;line-height:1.25;color:var(--ink)}i{display:block;font-style:normal;font-weight:700}.c{font-weight:400;font-size:14px;color:var(--mut)}
  .bar{position:relative;flex:1;height:100%;min-height:0;border:2.5px solid var(--ink);border-radius:10px;container-type:size;background:light-dark(#dfe6ec,#0c1318)}.bar::after{content:"";position:absolute;right:-9px;top:28%;height:44%;width:6px;border-radius:0 4px 4px 0;background:var(--ink)}
  .t{position:absolute;inset:0;display:grid;place-items:center;font-weight:700;font-size:min(86cqh,30cqw);line-height:1;color:var(--ink);border-radius:7px}
@supports not (width:1cqw){.t{font-size:28px}}</style>
