<script lang="ts">
  // Contacto de ayuda. No sale de este celular.
  import { say } from "./app.svelte"; import { country } from "./country.svelte"; import { contact, phone, saveContact } from "./sos";
  let { done }: { done?: () => void } = $props();
  const c = contact(); let name = $state(c?.name ?? ""), tel = $state(c?.phone ? "+" + c.phone : ""), has = $state(!!c);
  function save() { try { saveContact({ name: name.trim(), phone: phone(tel) }); has = true; say("Contacto guardado"); done?.(); } catch (e) { say((e as Error).message); } }
</script>
<form onsubmit={e => { e.preventDefault(); save(); }}><label>Nombre<input bind:value={name} maxlength="40" required></label><label>Celular con WhatsApp<input type="tel" bind:value={tel} required placeholder={country()?.cc === "CO" ? "300 123 4567" : "+ indicativo y número"}></label>
  <div class="row"><button class="pri">Guardar contacto</button>{#if has}<button type="button" onclick={() => { saveContact(null); has = false; name = tel = ""; say("Contacto borrado"); done?.(); }}>Borrar</button>{/if}</div></form>
<p class="note">Se guarda solo en este celular. Avísale a esa persona que la elegiste.</p>
