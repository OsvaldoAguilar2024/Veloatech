<script lang="ts">
  // Imagen del podio para WhatsApp. Se arma en el celular.
  import { say } from "./app.svelte"; import { crew } from "./crew.svelte"; import { altoOf } from "./altos"; import { podium } from "./podium"; import { drawPodium } from "./card"; import { canSend, exo, save, send } from "./send"; import Icon from "./Icon.svelte";
  let open = $state(false), cv = $state<HTMLCanvasElement>(), file = $state.raw<File | null>(null), fonts = $state(false), photo = $state.raw<ImageBitmap | null>(null), input = $state<HTMLInputElement>();
  const g = $derived(crew.g), a = $derived(altoOf(g?.alto)), rows = $derived(podium(g?.members ?? [])), key = $derived(JSON.stringify(rows.map(r => [r.m.name, r.m.at, r.m.s])));
  let turn = 0;
  $effect(() => { if (open && !fonts) void exo().then(() => (fonts = true)); });
  $effect(() => { key; if (!cv || !fonts || !g || !a || !rows.length) return; const el = cv, me = ++turn; file = null; drawPodium(el, { hill: a.name, group: g.name, at: rows[0].m.at!, rows, photo }); el.toBlob(b => { if (b && me === turn) file = new File([b], `podio-${a.id}.jpg`, { type: "image/jpeg" }); }, "image/jpeg", .92); });
  const text = $derived(rows.length ? `Así quedamos en ${a?.art}. Ganó ${rows[0].m.name}. Cronometrado con VelOAtech, el celular como ciclocomputador. https://velo.oatech.com.co` : "");
  async function pick() { const f = input?.files?.[0]; input!.value = ""; if (!f) return; try { photo = await createImageBitmap(f); } catch { say("No se pudo abrir esa foto. Prueba con otra."); } }
</script>
{#if !open}<button class="pri go" onclick={() => (open = true)}><Icon n="share" />Compartir el podio</button>
{:else}<canvas bind:this={cv} role="img" aria-label="Imagen del podio"></canvas>
  <input bind:this={input} type="file" accept="image/*" hidden onchange={pick} aria-label="Foto de fondo">
  <div class="row"><button class="pri" disabled={!file} onclick={() => send(file!, text)}>{canSend ? "Compartir" : "Guardar imagen"}</button><button onclick={() => input?.click()}>{photo ? "Cambiar foto" : "Poner una foto"}</button></div>
  {#if canSend}<button class="link" disabled={!file} onclick={() => save(file!)}>Guardar imagen</button>{/if}<button class="link" onclick={() => (open = false)}>Cerrar</button>
  <p class="note">Salen los nombres y tiempos de quienes aceptaron competir.</p>{/if}
<style>.go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px}canvas{display:block;width:100%;max-width:340px;margin:10px auto;border-radius:12px;aspect-ratio:4/5}</style>
