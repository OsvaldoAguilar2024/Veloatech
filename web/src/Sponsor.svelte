<script lang="ts">
  // Registro, inicio, historial y resumen. Nunca mientras se graba.
  import { call } from "./api"; import { place } from "./country.svelte";
  let { signup = false }: { signup?: boolean } = $props();
  type S = { id: number; name: string; text: string; url: string; logo: string | null };
  let s = $state<S | null>(null), broken = $state(false);
  $effect(() => { call("GET", `sponsor?cc=${place.cc}${signup ? "&place=signup" : ""}`).then(d => (s = d.sponsor)).catch(() => {}); });
</script>
{#if s}{@const x = s}
  <a class="card" href={x.url} target={x.url.startsWith("tel:") ? undefined : "_blank"} rel="noopener sponsored" onclick={() => { if (!signup) call("POST", `sponsor/${x.id}/click`, {}).catch(() => {}); }}>
    <small>{signup ? "Con el apoyo de" : "Patrocinador"}</small>
    {#if x.logo && !broken}<img src={x.logo} alt={x.name} onerror={() => (broken = true)}>{:else}<b>{x.name}</b>{/if}
    <span>{x.text}</span>{#if x.url.startsWith("tel:")}<em>Toca para llamar</em>{/if}
  </a>
{/if}
<style>a{display:block;margin:20px 0 8px;text-decoration:none;color:var(--ink);overflow-wrap:anywhere}small{display:block;color:var(--mut);margin-bottom:8px}img{display:block;width:auto;max-width:100%;max-height:150px;border-radius:8px;margin-bottom:10px;background:#fff}b,em{display:block}em{font-style:normal;font-weight:600;color:var(--acc);margin-top:4px}</style>
