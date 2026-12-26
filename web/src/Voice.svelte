<script lang="ts">
  // Preferencias de los avisos.
  import { app } from "./app.svelte"; import { show } from "./flash.svelte"; import { heard, setVoice, speak, voice } from "./voice.svelte";
  const p = $derived(voice.p), KM = [[1, "Cada km"], [5, "Cada 5 km"], [10, "Cada 10 km"], [0, "Nunca"]] as const, D = [[15, "15 min"], [20, "20 min"], [30, "30 min"], [0, "Nunca"]] as const, E = [[30, "30 min"], [45, "45 min"], [60, "60 min"], [0, "Nunca"]] as const;
  const on = (v: boolean) => { setVoice({ on: v }); if (v) speak("Listo. Te aviso en la ruta."); };
  let trial = $state(""), testing = $state(false);
  const sample = () => { show("Kilómetro 10. Promedio 24. Tiempo 25 minutos."); show("Toma agua."); };
  async function test() { testing = true; trial = ""; const r = await speak("Kilómetro 10. Promedio 24. Tiempo 25 minutos.", true); testing = false; trial = r === "voz" ? "¿No la oyes? Sube el volumen de multimedia y revisa si hay audífonos o un parlante conectado por Bluetooth." : "La voz del celular no respondió, así que sonó un tono. En Android, busca «Texto a voz» en los Ajustes, elige el motor de Google y descarga la voz en español. Luego vuelve a probar."; }
  let hr = $state<number | null>(voice.p.hr || null);
</script>
{#snippet pick(name: string, k: "km" | "drink" | "eat", opts: readonly (readonly [number, string])[])}<p class="q">{name}</p><div class="o" role="group" aria-label={name}>{#each opts as [v, t]}<button aria-pressed={p[k] === v} class:pri={p[k] === v} onclick={() => setVoice({ [k]: v })}>{t}</button>{/each}</div>{/snippet}
<div class="card"><label class="check"><input type="checkbox" checked={p.show} onchange={e => { setVoice({ show: e.currentTarget.checked }); if (p.show) sample(); }}>Mostrarlos en grande en la pantalla</label><label class="check"><input type="checkbox" checked={p.on} onchange={e => on(e.currentTarget.checked)}>Decirlos con voz</label>
  {#if p.on || p.show}
    {@render pick("Resumen de distancia, promedio y tiempo", "km", KM)}{@render pick("Recordar tomar agua", "drink", D)}{@render pick("Recordar comer algo", "eat", E)}
    {#if app.user?.heart}<label>Avisar si el pulso pasa de (ppm)<input type="number" inputmode="numeric" min="100" max="230" placeholder="Sin aviso" bind:value={hr} onchange={() => setVoice({ hr: hr && hr >= 100 && hr <= 230 ? hr : 0 })}></label>{/if}
    <p class="note">También avisa las subidas, si te sales de la ruta cargada y si un compañero de tu grupo se separa. {p.on ? "Sube el volumen del celular." : ""}{!p.on || heard.ok ? "" : " Este celular no tiene voz en español: sonará un tono."}</p>
    <button disabled={testing} onclick={() => { if (p.show) sample(); if (p.on) void test(); }}>{testing ? "Probando" : "Probar los avisos"}</button>{#if trial}<p class="note" role="status">{trial}</p>{/if}{/if}
</div>
<style>.card{margin:6px 0}.q{margin:12px 0 6px;font-weight:600}.o{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.o button{padding:6px 2px;font-size:14px}.card>button{width:100%}</style>
