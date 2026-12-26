<script lang="ts">
  // Aviso grande y breve en el centro. Los toques pasan a través.
  import { flash } from "./flash.svelte";
  const n = $derived(flash.now);
</script>
{#if n}{#key n.id}<div class="f {n.tone}" role="status">
  <div class="c">{#if n.num}<strong class:lg={n.num.length > 3}>{n.num}</strong>{#if n.icon === "km"}<span>km</span>{:else if n.icon === "hr"}<span>ppm</span>{/if}
    {:else}<svg viewBox="0 0 24 24" aria-hidden="true">{#if n.icon === "drop"}<path class="s" d="M12 3c3.500 4.300 6 7.400 6 10.800a6 6 0 0 1-12 0C6 10.400 8.500 7.300 12 3z" />
      {:else if n.icon === "food"}<path d="M7 3v6.500a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 21v-8c-2-.6-2.500-3-2.500-5 0-2.700 1-4.500 2.500-5z" />
      {:else if n.icon === "both"}<path class="s" d="M7 6c2.300 2.900 4 5 4 7.200a4 4 0 0 1-8 0C3 11 4.700 8.900 7 6z" /><path d="M14 4v5a2 2 0 0 0 4 0V4M16 4v16M21 20v-7c-1.300-.5-1.500-2.500-1.500-4 0-2.200.6-4 1.500-5z" />
      {:else if n.icon === "peak"}<path d="M2.500 19.500 9.500 6l4 7.500 2-3 6 9z" />{:else if n.icon === "cup"}<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4a3.500 3.500 0 0 0 3.500 4M17 5.500h3a3.500 3.500 0 0 1-3.500 4M12 14v4M8 20.500h8" />
      {:else if n.icon === "warn"}<path d="M12 4 21 19.500H3zM12 10v4.500M12 17v.2" />{:else if n.icon === "pin"}<path d="M5 12.500l4.500 4.500L19 7.500" />{:else}<path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.700 2.900-5.500 6.500-5.500s6.500 1.800 6.500 5.500zM15.500 4.300a3.500 3.500 0 0 1 0 6.400M18 14.900c2.100.700 3.500 2.300 3.500 5.100" />{/if}</svg>{/if}</div>
  <b>{n.big}</b>{#each n.small as s}<small>{s}</small>{/each}
</div>{/key}{/if}
<style>
  .f{position:fixed;inset:0;z-index:6;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:0 14px;text-align:center;color:#fff;--c:#0b4fb3;animation:in .2s ease-out}
  .c{width:min(54vw,240px);aspect-ratio:1;border-radius:50%;background:var(--c);border:5px solid #fff;opacity:.93;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 4px 24px #0007}
  strong{font-size:min(25vw,108px);line-height:.95;font-weight:800;letter-spacing:-.03em}.lg{font-size:min(17vw,74px)}span{font-size:28px;font-weight:700;line-height:1}
  svg{width:64%;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.s{fill:#fff}
  b,small{background:var(--c);border-radius:22px;padding:6px 20px;max-width:100%;overflow-wrap:anywhere;box-shadow:0 2px 12px #0005}b{font-size:30px;line-height:1.15}small{font-size:22px;font-weight:600;background:#10181ef2}
  .water{--c:#0277a8}.food{--c:#a84a00}.alert{--c:#c62828}.good{--c:#1f7a3a}
  @keyframes in{from{opacity:0;transform:scale(.8)}}
</style>
