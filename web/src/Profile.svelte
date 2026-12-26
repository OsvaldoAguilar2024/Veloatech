<script lang="ts">
  // Altimetría: área con la posición. Se dibuja al tamaño real de la casilla.
  import { slopeColor, type Climb } from "./path";
  let { pts, at = null, total = null, climbs = [], done = false }: { pts: { d: number; e: number }[]; at?: number | null; total?: number | null; climbs?: Climb[]; done?: boolean } = $props();
  let w = $state(0), h = $state(0);
  const g = $derived.by(() => {
    if (pts.length < 2 || w < 20 || h < 20) return null;
    let lo = Infinity, hi = -Infinity; for (const p of pts) { lo = Math.min(lo, p.e); hi = Math.max(hi, p.e); }
    if (hi - lo < 40) hi = lo + 40; // Un terreno plano se ve plano.
    const D = total ?? pts[pts.length - 1].d, X = (d: number) => 9 + (w - 18) * d / Math.max(D, 1), Y = (e: number) => h - 8 - (h - 22) * (e - lo) / (hi - lo);
    const k = Math.max(1, Math.floor(pts.length / 240)), q = pts.filter((_, i) => i % k === 0 || i === pts.length - 1), line = (a: typeof q) => "M" + a.map(p => X(p.d).toFixed(1) + " " + Y(p.e).toFixed(1)).join("L");
    const area = (a: typeof q) => (a.length > 1 ? `${line(a)}L${X(a[a.length - 1].d).toFixed(1)} ${h}L${X(a[0].d).toFixed(1)} ${h}Z` : "");
    let p = q[q.length - 1]; if (at != null) for (const x of q) if (Math.abs(x.d - at) < Math.abs(p.d - at)) p = x;
    return { l: line(q), a: area(q), past: at != null ? area(q.filter(x => x.d <= at)) : "", c: climbs.map(c => ({ d: area(q.filter(x => x.d >= c.a && x.d <= c.b)), k: slopeColor(100 * c.gain / (c.b - c.a)) })), x: X(p.d), y: Y(p.e) };
  });
</script>
<div bind:clientWidth={w} bind:clientHeight={h}>{#if g}<svg width={w} height={h} role="img" aria-label="Altimetría"><path class="a" d={g.a} />{#each g.c as c}<path d={c.d} fill={c.k} opacity=".85" />{/each}{#if g.past}<path class="p" d={g.past} />{/if}<path class="l" d={g.l} />{#if !done}<circle cx={g.x} cy={g.y} r="7" />{/if}</svg>{/if}</div>
<style>div{width:100%;height:100%;min-width:0;min-height:0;overflow:hidden}svg{display:block}.a{fill:color-mix(in srgb,var(--logo-c) 30%,var(--card))}.p{fill:var(--card);opacity:.45}.l{fill:none;stroke:var(--logo-c);stroke-width:3;stroke-linejoin:round}circle{fill:var(--btn);stroke:#fff;stroke-width:3}@supports not (color:color-mix(in srgb,red,blue)){.a{fill:var(--line)}}</style>
