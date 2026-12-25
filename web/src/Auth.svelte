<script lang="ts">
  import { call, ApiError } from "./api"; import { setUser, sync, refresh, app } from "./app.svelte"; import { COUNTRIES, place } from "./country.svelte"; import { TAGLINE } from "./brand"; import Logo from "./Logo.svelte"; import Sponsor from "./Sponsor.svelte";
  let { done }: { done?: () => void } = $props();
  let stage = $state<"email" | "code" | "signup">("email"), email = $state(app.user?.email ?? ""), code = $state(""), err = $state(""), busy = $state(false);
  let f = $state({ name: "", city: "", country: place.cc, adult: false, account: false, terms: false, heart: false, ads: false });
  async function run(e: Event | null, fn: () => Promise<void>) {
    e?.preventDefault(); if (busy) return; busy = true; err = "";
    try { await fn(); } catch (x) { err = (x as Error).message; if (x instanceof ApiError && x.status === 401) stage = "email"; }
    busy = false;
  }
  const send = async () => { await call("GET", "me"); await call("POST", "auth/start", { email }); code = ""; stage = "code"; };
  async function enter(u: any) { if (app.user?.id !== u.id) app.rides = []; setUser(u); done?.(); await refresh(); void sync(); }
</script>
<main>
  {#if stage === "email"}
    <h1 class="brand"><Logo stacked /></h1><p class="tag">{TAGLINE}</p><p>Tu celular como ciclocomputador: velocidad, potencia, cadencia y recorrido.</p>
    <form onsubmit={e => run(e, send)}>
      <label>Correo<input type="email" bind:value={email} required autocomplete="email" maxlength="254" placeholder="nombre@correo.com"></label>
      <button class="pri" disabled={busy}>{busy ? "Enviando" : "Recibir código"}</button>
    </form>
    <p class="note">Sirve para crear tu cuenta o para entrar. No necesitas contraseña.</p>
  {:else if stage === "code"}
    <h1>Revisa tu correo</h1><p>Enviamos un código de 6 números a <b>{email}</b>. Vence en 10 minutos.</p>
    <form onsubmit={e => run(e, async () => { const d = await call("POST", "auth/verify", { email, code }); d.needs_signup ? (stage = "signup") : await enter(d.user); })}>
      <label>Código<input bind:value={code} required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{'{6}'}" maxlength="6"></label>
      <button class="pri" disabled={busy}>Continuar</button>
    </form>
    <div class="row"><button class="link" onclick={() => run(null, send)}>Enviar otro código</button><button class="link" onclick={() => (stage = "email")}>Cambiar correo</button></div>
  {:else}
    <h1>Crea tu cuenta</h1>
    <form onsubmit={e => run(e, async () => enter((await call("POST", "auth/signup", { ...f })).user))}>
      <label>Nombre<input bind:value={f.name} required maxlength="80" autocomplete="name"></label>
      <label>Ciudad<input bind:value={f.city} required maxlength="80" autocomplete="address-level2"></label>
      <label>País<select bind:value={f.country} required><option value="" disabled>Escoge tu país</option>{#each COUNTRIES as c}<option value={c.cc}>{c.name}</option>{/each}<option value="ZZ">Otro país</option></select></label>
      <label class="check"><input type="checkbox" bind:checked={f.adult} required>Soy mayor de 18 años</label>
      <label class="check"><input type="checkbox" bind:checked={f.account} required><span>Autorizo guardar mi cuenta y mis recorridos según la <a href="/privacidad/" target="_blank">política de datos</a></span></label>
      <label class="check"><input type="checkbox" bind:checked={f.terms} required><span>Acepto los <a href="/terminos/" target="_blank">términos de uso</a>. Entiendo que es un piloto gratuito, que puede fallar y que ruedo bajo mi responsabilidad</span></label>
      <h2>Opcional</h2>
      <label class="check"><input type="checkbox" bind:checked={f.heart}>Autorizo guardar mi frecuencia cardiaca (pulso). Es un dato de salud y puedo usar la aplicación sin darlo</label>
      <label class="check"><input type="checkbox" bind:checked={f.ads}>Quiero recibir ofertas de ciclismo por correo</label>
      <button class="pri" disabled={busy}>Crear cuenta</button>
    </form>
  {/if}
  {#if err}<p class="err" role="alert">{err}</p>{/if}
  <Sponsor signup />
</main>
<style>.brand{max-width:290px;margin:16px auto 14px}.tag{color:var(--acc);font-weight:600;margin:0 0 24px;text-align:center}main{max-width:440px;margin:0 auto;padding:max(24px,env(safe-area-inset-top)) 20px 32px}select{width:100%}form .pri{width:100%;margin-top:8px}</style>
