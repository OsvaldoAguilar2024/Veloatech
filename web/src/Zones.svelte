<script lang="ts">
  import { ZONES } from "./engine"; import { hms } from "./format";
  let { zones }: { zones: number[] } = $props();
  const max = $derived(Math.max(1, ...zones));
</script>
<div class="z">{#each ZONES as z, i}<span>{z[0]}</span><i style="width:{(zones[i] ?? 0) / max * 100}%"></i><span class="t">{hms(zones[i] ?? 0)}</span>{/each}</div>
<style>.z{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 10px;align-items:center;font-size:14px;margin:10px 0}i{height:14px;border-radius:4px;background:var(--acc)}.t{text-align:right}</style>
