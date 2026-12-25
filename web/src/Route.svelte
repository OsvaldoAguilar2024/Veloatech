<script lang="ts">
  // Mapa de calles con el recorrido. Sin señal, o apagado, queda la línea.
  import L from "leaflet"; import "leaflet/dist/leaflet.css";
  import { untrack } from "svelte";
  import { app } from "./app.svelte"; import Trace from "./Trace.svelte"; import { crew } from "./crew.svelte"; import { color, initials, OLD } from "./crew";
  let { track, live = false, plan = null, fit = false }: { track: [number, number][]; live?: boolean; plan?: [number, number][] | null; fit?: boolean } = $props();
  let el = $state<HTMLDivElement>(), map = $state.raw<L.Map>();
  let line: L.Polyline, dot: L.CircleMarker, drawn = 0, crewLayer: L.LayerGroup;
  const url = $derived(app.map ? app.user?.map_url : ""), at = $derived(live ? (app.here ?? track[track.length - 1]) : track[track.length - 1]);
  const night = matchMedia("(prefers-color-scheme: dark)"); let sys = $state(night.matches);
  $effect(() => { const f = () => (sys = night.matches); night.addEventListener("change", f); return () => night.removeEventListener("change", f); });

  $effect(() => {
    if (!el || !url) return;
    plan; const box = el, src = url, gestures = !live; // En ruta el dedo cambia de pantalla; el mapa sigue solo al ciclista.
    return untrack(() => {
      const m = L.map(box, { zoomControl: false, attributionControl: false, dragging: gestures, touchZoom: gestures, scrollWheelZoom: false, doubleClickZoom: gestures, boxZoom: false, keyboard: gestures, zoomAnimation: gestures, fadeAnimation: false, maxZoom: 19 });
      L.control.attribution({ prefix: false }).addTo(m);
      L.control.zoom({ position: "topright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
      const credit = document.createElement("span"); credit.textContent = app.user?.map_credit ?? "";
      L.tileLayer(src, { maxZoom: 19, keepBuffer: 1, updateWhenIdle: true, attribution: src.includes("openstreetmap.org") ? `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${credit.innerHTML}</a>` : credit.innerHTML }).addTo(m);
      if (plan) { L.polyline(plan, { color: "#fff", weight: 9, opacity: .8 }).addTo(m); L.polyline(plan, { color: "#e8730c", weight: 5, opacity: 1 }).addTo(m); }
      line = L.polyline(track, { color: "#0065e6", weight: 6, opacity: 1 }).addTo(m); drawn = track.length;
      dot = L.circleMarker(at ?? [4.65, -74.1], { radius: 9, color: "#fff", weight: 3, fillColor: "#0065e6", fillOpacity: 1 });
      crewLayer = L.layerGroup().addTo(m);
      if (at) dot.addTo(m);
      if (live || track.length < 2) m.setView(at ?? [4.65, -74.1], at ? 16 : 11); else m.fitBounds(line.getBounds(), { padding: [24, 24], maxZoom: 17 });
      const ro = new ResizeObserver(() => { m.invalidateSize({ animate: false }); if (!live && track.length > 1) m.fitBounds(line.getBounds(), { padding: [24, 24], maxZoom: 17, animate: false }); });
      ro.observe(box); map = m;
      return () => { ro.disconnect(); m.remove(); map = undefined; };
    });
  });
  $effect(() => { const c = (app.dark ?? sys) ? "#12e0f8" : "#0065e6"; if (map) { line.setStyle({ color: c }); dot.setStyle({ fillColor: c }); } });
  $effect(() => {
    const n = track.length, p = at;
    if (!map) return;
    if (n < drawn) { line.setLatLngs(track); drawn = n; }
    for (; drawn < n; drawn++) line.addLatLng(track[drawn]);
    if (p) { dot.setLatLng(p); if (!map.hasLayer(dot)) { dot.addTo(map); map.setView(p, 16, { animate: false }); } else if (live && !(fit && seen.length)) map.panTo(p, { animate: false }); }
  });
  // Compañeros. En el mapa del grupo, el encuadre los incluye a todos.
  const seen = $derived(live ? (crew.g?.members ?? []).filter(m => !m.me && m.lat != null) : []);
  $effect(() => {
    const list = seen;
    if (!map) return;
    crewLayer.clearLayers();
    for (const m of list) { const e = document.createElement("span"); e.textContent = initials(m.name); e.style.background = color(m.id); if ((m.ago ?? 0) > OLD) e.className = "old"; L.marker([m.lat!, m.lon!], { interactive: false, keyboard: false, title: m.name, icon: L.divIcon({ className: "mate", html: e, iconSize: [34, 34] }) }).addTo(crewLayer); }
    const p = untrack(() => at); if (fit && list.length && p) map.fitBounds(L.latLngBounds([p, ...list.map(m => [m.lat!, m.lon!] as [number, number])]), { padding: [34, 34], maxZoom: 16, animate: false });
  });
</script>
{#if url}<div class="m" class:dark={app.dark ?? sys} bind:this={el} role="region" aria-label="Mapa del recorrido"></div>{:else}<Trace {track} {plan} mates={seen} />{/if}
<style>
  .m{width:100%;height:100%;min-height:120px;background:var(--card);z-index:0}
  .dark :global(.leaflet-tile-pane){filter:invert(1) hue-rotate(180deg) brightness(.95) contrast(.9)}
  .m :global(.mate span){display:block;width:34px;height:34px;border-radius:50%;border:3px solid #fff;color:#fff;font:700 13px/28px system-ui;text-align:center;box-shadow:0 1px 5px #0007}.m :global(.mate .old){opacity:.6}
  .m :global(.leaflet-bar a){width:46px;height:46px;line-height:46px;font-size:24px;background:var(--card);color:var(--ink);border-color:var(--line)}
  .m :global(.leaflet-control-attribution){background:var(--card);color:var(--mut);font-size:12px;padding:2px 6px}.m :global(.leaflet-control-attribution a){color:var(--link,var(--acc))}
</style>
