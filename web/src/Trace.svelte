<script lang="ts">
  import { color, initials, type Mate } from "./crew";
  let { track, plan = null, mates = [] }: { track: [number, number][]; plan?: [number, number][] | null; mates?: Mate[] } = $props();
  const path = $derived.by(() => {
    if (track.length < 2 && !plan) return null;
    const k = Math.cos((plan ?? track)[0][0] * Math.PI / 180), thin = (t: [number, number][]) => { const n = Math.max(1, Math.floor(t.length / 800)); return t.filter((_, i) => i % n === 0 || i === t.length - 1).map(([a, o]) => [o * k, -a]); }, p = thin(track), z = plan ? thin(plan) : [], w = mates.map(m => [m.lon! * k, -m.lat!]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of [...p, ...z, ...w]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = 270 / Math.max(x1 - x0, y1 - y0, 1e-5), to = (t: number[][]) => t.map(([x, y]) => [150 + (x - (x0 + x1) / 2) * s, 150 + (y - (y0 + y1) / 2) * s]), q = to(p), dd = (t: number[][]) => "M" + t.map(a => a[0].toFixed(1) + " " + a[1].toFixed(1)).join("L");
    return { d: q.length > 1 ? dd(q) : "", plan: z.length ? dd(to(z)) : "", a: q[0], b: q[q.length - 1], w: to(w) };
  });
</script>
<svg viewBox="0 0 300 300" role="img" aria-label="Recorrido">
  {#if path}{#if path.plan}<path class="plan" d={path.plan} />{/if}<path d={path.d} />{#if path.a}<circle class="a" cx={path.a[0]} cy={path.a[1]} r="5" /><circle cx={path.b[0]} cy={path.b[1]} r="7" />{/if}{#each path.w as [x, y], i}<g transform="translate({x} {y})"><circle r="12" style="fill:{color(mates[i].id)};stroke:#fff;stroke-width:2" /><text y="4" style="fill:#fff;font-size:11px;font-weight:700">{initials(mates[i].name)}</text></g>{/each}{:else}<text x="150" y="150">Tu recorrido aparecerá aquí</text>{/if}
</svg>
<style>
  svg{width:100%;max-height:52vh;background:var(--card);border:1px solid var(--line);border-radius:12px;display:block}
  path{fill:none;stroke:var(--acc);stroke-width:4;stroke-linejoin:round;stroke-linecap:round}.plan{stroke:#e8730c}circle{fill:var(--acc)}.a{fill:var(--ink)}text{fill:var(--mut);text-anchor:middle;font-size:14px}
</style>
