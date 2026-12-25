<script lang="ts">
  // Documentos nuevos por aceptar, cada uno por separado, y el país si falta.
  import { app, say, setUser } from "./app.svelte"; import { call } from "./api"; import { COUNTRIES, place } from "./country.svelte";
  const u = $derived(app.user!); let pol = $state(false), ter = $state(false), cc = $state(place.cc || "ZZ"), busy = $state(false);
  const needP = $derived(u.policy_ok === false), needT = $derived(u.terms_ok === false);
  async function go(e: Event) {
    e.preventDefault(); busy = true;
    try {
      if (!u.country) setUser((await call("PATCH", "me", { country: cc })).user);
      if (needP) setUser((await call("POST", "me/consents", { kind: "account", granted: true })).user);
      if (needT) setUser((await call("POST", "me/consents", { kind: "terms", granted: true })).user);
      say("Gracias. Quedó registrado");
    } catch (x) { say((x as Error).message); }
    busy = false;
  }
</script>
<form class="card" onsubmit={go}><b>Antes de seguir</b><p>Ya hay ciclistas de varios países y actualizamos nuestros documentos. Léelos y confirma.</p>
  {#if !u.country}<label>¿En qué país vives?<select bind:value={cc}>{#each COUNTRIES as c}<option value={c.cc}>{c.name}</option>{/each}<option value="ZZ">Otro país</option></select></label>{/if}
  {#if needP}<label class="check"><input type="checkbox" bind:checked={pol} required><span>Acepto la nueva <a href="/privacidad/" target="_blank">política de datos</a></span></label>{/if}
  {#if needT}<label class="check"><input type="checkbox" bind:checked={ter} required><span>Acepto los <a href="/terminos/" target="_blank">términos de uso</a>. Entiendo que es un piloto gratuito, que puede fallar y que ruedo bajo mi responsabilidad</span></label>{/if}
  <button class="pri" disabled={busy}>Confirmar</button></form>
<style>form{margin-bottom:8px}p{margin:6px 0 10px}select,.pri{width:100%}</style>
