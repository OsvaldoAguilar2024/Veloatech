<script lang="ts">
  // Modo bolsillo: todo negro, sigue grabando y no responde a los toques. Se abre con el dedo quieto 2 segundos.
  import { onMount } from "svelte"; import { app, setPocket } from "./app.svelte"; import { hms, nf } from "./format";
  const HOLD = 2000, SEE = 6000;
  let el = $state<HTMLElement | null>(null), lit = $state(true), p = $state(0), finger = -1, t0 = 0, raf = 0, off: ReturnType<typeof setTimeout>;
  const L = $derived(app.live);
  function wake() { lit = true; clearTimeout(off); off = setTimeout(() => (lit = false), SEE); }
  const stop = () => { finger = -1; p = 0; cancelAnimationFrame(raf); };
  const run = () => { if (finger < 0) return; p = Math.min(1, (performance.now() - t0) / HOLD); if (p === 1) { stop(); try { navigator.vibrate?.(80); } catch { /* */ } setPocket(false); } else raf = requestAnimationFrame(run); };
  function down(e: PointerEvent) { e.stopPropagation(); const was = lit; wake(); if (!was || !e.isPrimary || finger >= 0) { stop(); return; } finger = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(finger); t0 = performance.now(); run(); }
  function move(e: PointerEvent) { if (e.pointerId !== finger) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop(); }
  onMount(() => {
    const block = (e: Event) => e.cancelable && e.preventDefault(), back = () => history.pushState({ pocket: 1 }, ""); // el gesto de atrás no debe sacar de la app
    el!.addEventListener("touchstart", block, { passive: false }); el!.addEventListener("touchmove", block, { passive: false }); el!.addEventListener("contextmenu", block);
    back(); addEventListener("popstate", back); wake();
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
    return () => { stop(); clearTimeout(off); removeEventListener("popstate", back); if (history.state?.pocket) history.back(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  });
</script>
<div class="k" bind:this={el} onpointerdown={wake} role="presentation">
  <div class="in" class:lit>
    <p class="s">{L?.recording ? "Grabando" : "En pausa"}</p><p class="n">{nf((L?.dist ?? 0) / 1000, 2)} <small>km</small></p><p class="n t">{hms(L?.moving ?? 0)}</p>
    <button aria-label="Mantén 2 segundos para abrir" onpointerdown={down} onpointermove={move} onpointerup={stop} onpointercancel={stop} onkeydown={e => { if (e.key === "Enter") setPocket(false); }}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" /><circle class="g" cx="50" cy="50" r="45" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - p} transform="rotate(-90 50 50)" /><path d="M36 48V38a14 14 0 0 1 28 0v10M31 48h38v26H31z" /></svg></button>
    <p>Deja el dedo aquí 2 segundos para abrir</p><p class="w">No apagues la pantalla con el botón del celular: dejaría de grabar.</p>
  </div>
</div>
<style>
  .k{position:fixed;inset:0;z-index:60;background:#000;color:#9fb0bb;display:grid;place-items:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;text-align:center}
  .in{opacity:0;transition:opacity .5s;padding:20px;max-width:340px}.lit{opacity:1;transition:opacity .1s}
  p{margin:6px 0;font-size:17px}.s{font-size:20px;font-weight:600}.n{font-size:52px;font-weight:700;line-height:1.05;color:#dfe7ec}.n small{font-size:20px}.t{font-size:34px}
  button{width:150px;height:150px;border:0;border-radius:50%;background:none;padding:0;margin:26px auto 10px;display:block;touch-action:none}svg{width:100%;display:block}circle{fill:none;stroke:#33424c;stroke-width:6}.g{stroke:#12e0f8}path{fill:none;stroke:#dfe7ec;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}.w{font-size:15px;margin-top:16px}
</style>
