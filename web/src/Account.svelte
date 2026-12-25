<script lang="ts">
  import { app, setMap, setUser, say, wipeLocal, dropHeart, sync } from "./app.svelte"; import { call } from "./api"; import { COUNTRIES, place } from "./country.svelte"; import { loadAltos, my, removeAlto } from "./myaltos.svelte"; import Install from "./Install.svelte"; import Voice from "./Voice.svelte"; import Help from "./Help.svelte"; import { VERSION } from "./version"; import { checkVersion, update, ver } from "./update.svelte";
  let { ask }: { ask: (t: string, yes: () => void) => void } = $props();
  const u = app.user!; let f = $state({ name: u.name, city: u.city, country: u.country || place.cc || "ZZ", ftp: u.ftp, wheel_mm: u.wheel_mm, weight_kg: u.weight_kg, max_hr: u.max_hr ?? null }), busy = $state(false), age = $state<number | null>(null);
  const est = $derived(age && age >= 18 && age <= 100 ? Math.round(208 - .7 * age) : null);
  void loadAltos();
  async function run(fn: () => Promise<void>) { busy = true; try { await fn(); } catch (e) { say((e as Error).message); } busy = false; }
  const consent = (kind: "heart" | "ads", e: Event) => { const el = e.currentTarget as HTMLInputElement, on = el.checked, set = () => run(async () => { try { setUser((await call("POST", "me/consents", { kind, granted: on })).user); if (kind === "heart" && !on) await dropHeart(); say("Permiso actualizado"); } catch (x) { el.checked = !on; throw x; } });
    if (kind === "heart" && !on) { el.checked = true; ask("Se borrará la frecuencia cardiaca de todas tus salidas. ¿Continuar?", () => { el.checked = false; void set(); }); } else void set(); };
  const out = () => run(async () => { await sync(); const go = async () => { await call("POST", "auth/logout", {}); await wipeLocal(); };
    if (app.rides.some(r => !r.synced)) ask("Tienes salidas sin subir que se perderán. ¿Salir de todos modos?", () => run(go)); else await go(); });
  const data = () => run(async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(await call("GET", "me/export", undefined, 60000))], { type: "application/json" })); a.download = "mis-datos.json"; a.click(); });
</script>
<h1>Cuenta</h1><p class="note">{u.email}</p>
<form onsubmit={e => { e.preventDefault(); void run(async () => { setUser((await call("PATCH", "me", { ...f })).user); say("Cambios guardados"); }); }}>
  <label>Nombre<input bind:value={f.name} required maxlength="80"></label><label>Ciudad<input bind:value={f.city} required maxlength="80"></label>
  <label>País<select style="width:100%" bind:value={f.country}>{#each COUNTRIES as c}<option value={c.cc}>{c.name}</option>{/each}<option value="ZZ">Otro país</option></select></label>
  <label>FTP, en vatios<input type="number" inputmode="numeric" min="50" max="500" bind:value={f.ftp} required></label><p class="note">Tu potencia sostenible durante una hora. Define tus zonas.</p>
  <label>Peso, en kilos (opcional)<input type="number" inputmode="numeric" min="30" max="250" bind:value={f.weight_kg}></label><p class="note">Para mostrar vatios por kilo.</p>
  {#if app.user?.heart}<label>Frecuencia cardiaca máxima (opcional)<input type="number" inputmode="numeric" min="100" max="230" bind:value={f.max_hr}></label><p class="note">Para tus zonas de FC por colores.</p>
    <details><summary>No la sé</summary><label>Tu edad<input type="number" inputmode="numeric" min="18" max="100" bind:value={age}></label>{#if est}<button type="button" onclick={() => (f.max_hr = est)}>Usar {est} ppm</button>{/if}<p class="note">Es una estimación y puede variar bastante de una persona a otra. No guardamos tu edad.</p></details>{/if}
  <label>Contorno de la rueda, en milímetros<input type="number" inputmode="numeric" min="1000" max="2500" bind:value={f.wheel_mm} required></label><p class="note">Solo para el sensor de velocidad. Una rueda 700x25 mide 2105.</p>
  <button class="pri" disabled={busy}>Guardar</button>
</form>
<h2>Pantallas</h2><button onclick={() => (app.editing = true)}>Editar mis pantallas</button>
<h2>Avisos en la ruta</h2><Voice />
<h2>Contacto de ayuda</h2><Help />
<h2>Mis altos</h2>{#each my.list as a (a.id)}<div class="row" style="align-items:center"><span style="min-width:0;overflow-wrap:anywhere"><b>{a.name}</b><br><small class="note">{a.from}</small></span><button aria-label="Borrar {a.name}" onclick={() => ask(`¿Borrar ${a.name}? Los grupos que ya lo usan lo conservan hasta que se cierren.`, () => run(() => removeAlto(a.id)))}>Borrar</button></div>{:else}<p class="note">Aún no has creado altos. Abre una salida en la que hayas subido uno y toca Crear un alto.</p>{/each}
<h2>Bicicleta</h2><button onclick={() => (app.bike = true)}>Ver el desgaste de mi bici</button>
<Install />
<h2>Versión</h2><p>Tienes la versión {VERSION}{ver.old && ver.next ? `. La más reciente es la ${ver.next}` : ""}</p>
{#if ver.old}<button class="pri" disabled={ver.busy} onclick={() => run(update)}>{ver.busy ? "Actualizando" : "Actualizar a la última versión"}</button>
{:else}<button disabled={busy} onclick={() => run(async () => { const o = await checkVersion(true); if (o == null) throw new Error("No se pudo revisar. Intenta cuando tengas internet."); say(o ? "Hay una versión nueva" : "Ya tienes la última versión"); })}>Buscar actualización</button>{/if}
<h2>Permisos</h2>
<label class="check"><input type="checkbox" checked={app.user?.heart} onchange={e => consent("heart", e)}>Guardar mi frecuencia cardiaca (pulso), que es un dato de salud</label>
<label class="check"><input type="checkbox" checked={app.user?.ads} onchange={e => consent("ads", e)}>Recibir ofertas de ciclismo por correo</label>
<label class="check" style="margin-top:16px"><input type="checkbox" checked={app.map} onchange={e => setMap(e.currentTarget.checked)}>Mostrar el mapa de calles. Usa datos móviles; sin él se ve solo la línea del recorrido</label>
<h2>Colores</h2><div class="row">{#each [["Automática", null], ["Clara", false], ["Oscura", true]] as [t, v]}<button aria-pressed={app.dark === v} class:pri={app.dark === v} onclick={() => { app.dark = v as boolean | null; try { localStorage.setItem("dark", JSON.stringify(v)); } catch { /* */ } }}>{t}</button>{/each}</div>
<h2>Tus datos</h2><p><a href="/privacidad/" target="_blank">Política de datos</a>{" · "}<a href="/terminos/" target="_blank">Términos de uso</a>{#if u.staff}{" · "}<a href="/panel/">Panel del piloto</a>{/if}</p>
<div class="row"><button onclick={data} disabled={busy}>Descargar mis datos</button><button onclick={out} disabled={busy}>Cerrar sesión</button></div>
<p><button class="bad" disabled={busy} onclick={() => ask("Se borrarán tu cuenta y todas tus salidas. No se puede deshacer. ¿Borrar?", () => run(async () => { await call("DELETE", "me"); await wipeLocal(); }))}>Borrar mi cuenta</button></p>
