<script lang="ts">
  // Solo se usa en el historial y el resumen. Nunca mientras se graba.
  import { call } from "./api";
  let s = $state<{ id: number; name: string; text: string; url: string } | null>(null);
  $effect(() => { call("GET", "sponsor").then(d => (s = d.sponsor)).catch(() => {}); });
</script>
{#if s}{@const x = s}<a class="card" href={x.url} target="_blank" rel="noopener sponsored" onclick={() => { call("POST", `sponsor/${x.id}/click`, {}).catch(() => {}); }}><small>Publicidad</small><b>{x.name}</b><span>{x.text}</span></a>{/if}
<style>a{display:block;margin:16px 0;text-decoration:none;color:var(--ink)}small{display:block;color:var(--mut)}b{display:block}</style>
