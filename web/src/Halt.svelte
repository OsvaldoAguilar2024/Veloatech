<script lang="ts">
  // Aviso grande y transparente en el centro: detenido, en marcha o en pausa. Los toques pasan a través.
  import { untrack } from "svelte"; import { app } from "./app.svelte"; import { halt, moves, newHalt } from "./halt";
  let h = newHalt(), see = $state<"stop" | "go" | null>(null);
  const on = $derived(!!app.live?.recording), mov = $derived(moves(app.now.speed, app.now.power));
  $effect(() => { on; h = newHalt(); see = null; });
  $effect(() => { const t = app.now.t; untrack(() => { see = on ? halt(h, mov, t) : null; }); });
  const kind = $derived(on ? see : mov ? "lost" : "pause");
</script>
{#if kind}<div class="halt {kind}" role="status">
  <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" />{#if kind === "go"}<path d="M39 28l35 22-35 22z" />{:else if kind === "stop"}<path d="M32 32h36v36H32z" />{:else}<path d="M33 30h11v40H33zM56 30h11v40H56z" />{/if}</svg>
  <b>{kind === "go" ? "En marcha" : kind === "stop" ? "Detenido" : kind === "lost" ? "No estás grabando" : "En pausa"}</b>
  {#if kind !== "go"}<small>{kind === "stop" ? "Arranca y sigue solo" : "Toca Seguir para grabar"}</small>{/if}
</div>{/if}
<style>
  .halt{position:fixed;inset:0;z-index:5;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;--c:#c62828;animation:in .2s ease-out}
  svg{width:min(42vw,190px);opacity:.78}circle{fill:var(--c);stroke:#fff;stroke-width:4}path{fill:#fff}
  b,small{background:var(--c);color:#fff;border-radius:99px;padding:4px 18px}b{font-size:24px}small{font-size:16px;font-weight:600;background:#10181ee6}
  .stop svg,.pause svg{animation:calm .8s 5s forwards}
  .go{--c:#1f7a3a}.pause{--c:#9a5b00}
  @keyframes calm{to{opacity:.3}}
  @keyframes in{from{opacity:0;transform:scale(.85)}}
</style>
