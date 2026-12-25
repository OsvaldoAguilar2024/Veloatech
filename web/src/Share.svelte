<script lang="ts">
  // Imagen de la salida para estados y publicaciones.
  import { say } from "./app.svelte"; import { draw, hideEnds, HIDE_M, shareText } from "./card"; import type { Ride } from "./engine"; import Icon from "./Icon.svelte";
  import italic from "./fonts/exo-2-latin-wght-italic.woff2?url"; import normal from "./fonts/exo-2-latin-wght-normal.woff2?url";
  let { ride, track, ele }: { ride: Ride; track: [number, number][]; ele: number[] | null } = $props();
  let open = $state(false), tall = $state(true), hide = $state(true), photo = $state.raw<ImageBitmap | null>(null), cv = $state<HTMLCanvasElement>(), input = $state<HTMLInputElement>(), fonts = $state(false), file = $state.raw<File | null>(null);
  const parts = $derived(track.length < 2 ? [] : hide ? hideEnds(track) : [track]);
  const can = !!navigator.canShare?.({ files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] });
  $effect(() => { if (open && !fonts) Promise.all([new FontFace("Exo", `url(${italic})`, { weight: "100 900", style: "italic" }), new FontFace("Exo", `url(${normal})`, { weight: "100 900" })].map(async f => document.fonts.add(await f.load()))).catch(() => {}).then(() => (fonts = true)); });
  let turn = 0;
  $effect(() => {
    if (!cv || !fonts) return;
    const el = cv, me = ++turn; file = null; // El archivo queda listo antes del toque: el celular solo deja compartir justo después de tocar.
    draw(el, { name: ride.name, at: ride.started_at, dist: ride.distance_m, moving: ride.moving_s, asc: ride.ascent_m, parts, ele, photo, tall });
    el.toBlob(b => { if (b && me === turn) file = new File([b], `veloatech-${new Date(ride.started_at).toISOString().slice(0, 10)}.jpg`, { type: "image/jpeg" }); }, "image/jpeg", .92);
  });
  async function pick() { const f = input?.files?.[0]; input!.value = ""; if (!f) return; try { photo = await createImageBitmap(f); } catch { say("No se pudo abrir esa foto. Prueba con otra."); } }
  async function share() { try { await navigator.share({ files: [file!], text: shareText(ride.distance_m) }); } catch (e) { if ((e as Error).name !== "AbortError") save(); } }
  function save() { const a = document.createElement("a"); a.href = URL.createObjectURL(file!); a.download = file!.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); say("Imagen guardada en tu celular"); }
</script>
{#if !open}<button class="pri go" onclick={() => (open = true)}><Icon n="share" />Compartir como imagen</button>
{:else}<div class="card">
    <canvas bind:this={cv} class:tall role="img" aria-label="Imagen de tu salida con la distancia, el tiempo, el promedio y el ascenso"></canvas>
    <div class="o" role="group" aria-label="Tamaño"><button aria-pressed={tall} class:pri={tall} onclick={() => (tall = true)}>Para estados</button><button aria-pressed={!tall} class:pri={!tall} onclick={() => (tall = false)}>Para Facebook</button></div>
    <input bind:this={input} type="file" accept="image/*" hidden onchange={pick} aria-label="Foto de fondo">
    <div class="o"><button onclick={() => input?.click()}>{photo ? "Cambiar la foto" : "Poner una foto mía"}</button>{#if photo}<button onclick={() => (photo = null)}>Quitar la foto</button>{/if}</div>
    {#if track.length > 1}<label class="check"><input type="checkbox" bind:checked={hide}>Ocultar el inicio y el final</label>
      <p class="note">{!hide ? "Se verá el recorrido completo, también donde empiezas y terminas." : parts.length ? `No se dibuja lo que esté a menos de ${HIDE_M} m, para no mostrar dónde vives.` : "Esta salida es muy corta: con el inicio y el final ocultos no queda recorrido para dibujar."}</p>{/if}
    <button class="pri" disabled={!file} onclick={() => (can ? share() : save())}>{can ? "Compartir" : "Guardar imagen"}</button>
    {#if can}<button disabled={!file} onclick={save}>Guardar imagen</button>{/if}
    <p class="note">La imagen se arma en tu celular. Tu foto no se sube a VelOAtech.</p><button class="link" onclick={() => (open = false)}>Cerrar</button>
  </div>{/if}
<style>.go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%}.card{display:grid;gap:8px}.card p,.card label{margin:0}canvas{display:block;width:100%;max-width:340px;margin:0 auto;border-radius:12px;aspect-ratio:4/5}.tall{aspect-ratio:9/16;max-width:270px}.o{display:flex;gap:8px}.o button{flex:1}</style>
