<script lang="ts">
  let { label, value, unit = "", big = false }: { label: string; value: string; unit?: string; big?: boolean } = $props();
</script>
<div class="f" class:big><small>{label}</small><strong>{value}</strong>{#if unit}<em>{unit}</em>{/if}</div>
<style>
  .f{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 10px;min-width:0;overflow:hidden;white-space:nowrap}
  small{display:block;color:var(--mut);font-size:13px}
  strong{font-size:clamp(30px,10vw,50px);line-height:1.05}
  em{font-style:normal;color:var(--mut);font-size:14px;margin-left:4px}
  .big{grid-column:1/-1;text-align:center}.big strong{font-size:clamp(88px,32vw,160px)}
</style>
