<script lang="ts">
  // Arco con el número al centro. Con bandas de color marca la zona; sin bandas se llena hasta el valor.
  type Band = { to: number; c: string };
  let { v, text, unit, label, lo, hi, bands = [], mark = null, ticks = 0, tag = null, big = false, tone = "" }: { tone?: "" | "up" | "down"; v: number | null; text: string; unit: string; label: string; lo: number; hi: number; bands?: Band[]; mark?: number | null; ticks?: number; tag?: { t: string; c: string } | null; big?: boolean } = $props();
  const W = $derived(big ? 374 : 184), H = $derived(big ? 268 : 192), cx = $derived(W / 2), cy = $derived(big ? 172 : 90), r = $derived(big ? 134 : 74), sw = $derived(big ? 28 : 15);
  const A0 = Math.PI * .86, SP = Math.PI * 1.28, fr = (x: number) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  const pt = (R: number, f: number) => { const a = A0 + SP * f; return [cx + R * Math.cos(a), cy + R * Math.sin(a)].map(n => n.toFixed(1)).join(" "); };
  const arc = (a: number, b: number) => `M${pt(r, a)}A${r} ${r} 0 ${(b - a) * SP > Math.PI ? 1 : 0} 1 ${pt(r, b)}`;
  const tick = (f: number) => `M${pt(r + sw * .62, f)}L${pt(r - sw * .62, f)}`;
  const gap = .007, segs = $derived(bands.map((b, i) => ({ c: b.c, d: arc(fr(i ? bands[i - 1].to : lo) + (i ? gap : 0), fr(b.to) - (i < bands.length - 1 ? gap : 0)) })));
  const pos = $derived(bands.length ? v : mark), size = $derived(big ? (text.length > 4 ? 82 : 96) : text.length > 3 ? 46 : 54);
</script>
<svg viewBox="0 0 {W} {H}" role="img" aria-label="{label}: {text} {unit}{tag ? `, ${tag.t}` : ""}">
  {#if segs.length}{#each segs as s}<path d={s.d} stroke={s.c} stroke-width={sw} />{/each}
  {:else}<path class="bg" d={arc(0, 1)} stroke-width={sw} />{#if v != null && fr(v) > .003}<path class="on {tone}" d={arc(0, fr(v))} stroke-width={sw} />{/if}{/if}
  {#if pos != null && pos > 0}<path class="halo" d={tick(fr(pos))} stroke-width={big ? 9 : 11} /><path class="mk" d={tick(fr(pos))} stroke-width="5" />{/if}
  {#if ticks}{#each Array.from({ length: Math.round((hi - lo) / ticks) + 1 }, (_, i) => lo + i * ticks) as t}{@const p = pt(r + 27, fr(t)).split(" ")}<text class="m" x={p[0]} y={+p[1] + 5} font-size="15">{t}</text>{/each}{/if}
  <text class="n" x={cx} y={cy + (big ? 30 : 18)} font-size={size}>{text}</text>
  {#if big}<text class="m" x={cx} y={cy + 74} font-size="18">{label} {unit}</text>
  {:else}<text class="m" x={cx} y={cy + 38} font-size="14">{unit}</text>{#if tag}<rect x={cx - 60} y="139" width="120" height="26" rx="6" fill={tag.c} /><text x={cx} y="157" font-size="15" font-weight="700" fill="#fff">{tag.t}</text>{/if}<text class="m" x={cx} y="184" font-size="15">{label}</text>{/if}
</svg>
<style>
  svg{width:100%;height:100%;display:block}path{fill:none}text{text-anchor:middle}.n{fill:var(--ink);font-weight:700;letter-spacing:-.04em}.m{fill:var(--mut)}
  .bg{stroke:var(--line)}.on{stroke:var(--acc)}.up{stroke:light-dark(#1f8a3c,#41cf68)}.down{stroke:light-dark(#e06400,#ff9630)}.mk{stroke:var(--ink)}.halo{stroke:var(--card)}
</style>
