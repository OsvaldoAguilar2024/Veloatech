<script lang="ts">
  // Números de emergencia del país donde está el celular.
  import { COUNTRIES, OTHER, country, place, setCountry } from "./country.svelte";
  let change = $state(false);
  const c = $derived(country());
</script>
{#each c?.sos ?? OTHER as [n, what]}<a class="btn" href="tel:{n}">Llamar al {n}<small>{what[0].toUpperCase() + what.slice(1)}{c ? `, ${c.name}` : ""}</small></a>{/each}
{#if change || !c}<label>¿En qué país estás?<select value={place.cc} onchange={e => { setCountry(e.currentTarget.value); change = false; }}><option value="">Otro país</option>{#each COUNTRIES as x}<option value={x.cc}>{x.name}</option>{/each}</select></label>
{:else}<button class="link" onclick={() => (change = true)}>No estoy en {c.name}</button>{/if}
<style>.btn{display:grid;place-items:center;align-content:center;min-height:60px;margin-top:10px;border:1px solid var(--line);border-radius:10px;font-weight:700;font-size:19px;text-decoration:none;color:var(--ink)}small{font-weight:400;font-size:15px;color:var(--mut)}select{width:100%}</style>
