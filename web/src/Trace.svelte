<script lang="ts">
  let { track }: { track: [number, number][] } = $props();
  const path = $derived.by(() => {
    if (track.length < 2) return null;
    const k = Math.cos(track[0][0] * Math.PI / 180), n = Math.max(1, Math.floor(track.length / 800));
    const p = track.filter((_, i) => i % n === 0 || i === track.length - 1).map(([a, o]) => [o * k, -a]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = 270 / Math.max(x1 - x0, y1 - y0, 1e-5), q = p.map(([x, y]) => [150 + (x - (x0 + x1) / 2) * s, 150 + (y - (y0 + y1) / 2) * s]);
    return { d: "M" + q.map(a => a[0].toFixed(1) + " " + a[1].toFixed(1)).join("L"), a: q[0], b: q[q.length - 1] };
  });
</script>
<svg viewBox="0 0 300 300" role="img" aria-label="Recorrido">
  {#if path}<path d={path.d} /><circle class="a" cx={path.a[0]} cy={path.a[1]} r="5" /><circle cx={path.b[0]} cy={path.b[1]} r="7" />{:else}<text x="150" y="150">Tu recorrido aparecerá aquí</text>{/if}
</svg>
<style>
  svg{width:100%;max-height:52vh;background:var(--card);border:1px solid var(--line);border-radius:12px;display:block}
  path{fill:none;stroke:var(--acc);stroke-width:4;stroke-linejoin:round;stroke-linecap:round}circle{fill:var(--acc)}.a{fill:var(--ink)}text{fill:var(--mut);text-anchor:middle;font-size:14px}
</style>
