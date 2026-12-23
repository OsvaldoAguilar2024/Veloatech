<script lang="ts">
  // La subida en curso por tramos de color. Entre subidas muestra la ruta completa y cuánto falta para la próxima.
  import { eleAt, reversed, slices, slopeColor } from "./path"; import type { Ctx } from "./fields"; import { nf } from "./format"; import Profile from "./Profile.svelte";
  let { r }: { r: Ctx["r"] } = $props();
  let w = $state(0), h = $state(0);
  const km = (m: number) => nf(m / 1000, 1) + " km", c = $derived(r?.climb ?? null), d = $derived(r?.pos?.d ?? 0), parts = $derived(r && c ? slices(r.path, c) : []);
  const all = $derived(r?.path.e ? r.path.e.map((e, i) => ({ d: i * r.path.step, e })) : []);
  const num = $derived(r && c ? r.path.climbs.indexOf(c) + 1 : 0), next = $derived(r ? r.path.climbs.find(x => x.a > d) : null);
  const note = $derived(!r ? "" : !r.path.e ? "Esta ruta no trae altitud" : !r.pos ? "Buscando tu posición en la ruta" : r.pos.off ? "Estás fuera de la ruta" : reversed(r.pos) ? "Vas en sentido contrario a la ruta" : next ? `Próxima subida en ${km(next.a - d)}: ${km(next.b - next.a)} al ${nf(100 * next.gain / (next.b - next.a), 1)} %` : r.path.climbs.length ? "No quedan más subidas" : "Esta ruta no tiene subidas largas");
  const g = $derived.by(() => {
    if (!r || !c || w < 20 || h < 30) return null;
    const p = r.path, N = 48, base = h - 4, e0 = eleAt(p, c.a)!, span = Math.max(c.gain * 1.02, 30), X = (x: number) => 8 + (w - 16) * (x - c.a) / (c.b - c.a), Y = (e: number) => base - 24 - (h - 46) * (e - e0) / span;
    const run = (a: number, b: number) => Array.from({ length: Math.max(3, Math.ceil(N * (b - a) / (c.b - c.a))) + 1 }, (_, i, A = Math.max(3, Math.ceil(N * (b - a) / (c.b - c.a)))) => { const x = a + (b - a) * i / A; return `${X(x).toFixed(1)} ${Y(eleAt(p, x)!).toFixed(1)}`; }).join("L");
    const x = Math.min(Math.max(d, c.a), c.b);
    return { base, seg: parts.map(s => ({ d: `M${X(s.a).toFixed(1)} ${base}L${run(s.a, s.b)}L${X(s.b).toFixed(1)} ${base}Z`, k: slopeColor(s.g), g: s.g, x: (X(s.a) + X(s.b)) / 2, past: s.b <= x, w: X(s.b) - X(s.a) })), top: "M" + run(c.a, c.b), x: X(x), y: Y(eleAt(p, x)!) };
  });
</script>
{#if !r}<p class="msg"><b>Sin ruta</b>Carga una ruta antes de salir para ver las subidas</p>
{:else if c}
  <div class="v"><p><b>Subida {num} de {r.path.climbs.length}</b> {km(c.b - c.a)} al {nf(100 * c.gain / (c.b - c.a), 1)} %</p>
    <div class="ch" bind:clientWidth={w} bind:clientHeight={h}>{#if g}<svg width={w} height={h} role="img" aria-label="Perfil de la subida. Pendiente por tramo: {parts.map(s => nf(s.g)).join(', ')} por ciento">
      {#each g.seg as s}<path d={s.d} fill={s.k} opacity={s.past ? .35 : 1} />{#if s.w > 17}<text x={s.x} y={g.base - 7} class:past={s.past} style="fill:{!s.past && (s.g >= 11 || (s.g >= 3 && s.g < 5)) ? '#fff' : ''}">{nf(s.g)}</text>{/if}{/each}
      <path class="t" d={g.top} /><path class="x" d="M{g.x} {Math.max(2, g.y - 26)}V{g.base}" /><circle cx={g.x} cy={g.y} r="9" /></svg>{/if}</div></div>
{:else}<div class="v"><p>{note}</p><div class="ch"><Profile pts={all} at={r.pos && !r.pos.off ? d : null} done={!r.pos || r.pos.off} climbs={r.path.climbs} total={r.path.total} /></div></div>{/if}
<style>
  .v{width:100%;height:100%;display:flex;flex-direction:column;min-height:0;text-align:left}p{margin:2px 2px 0;font-size:15px;line-height:1.3;color:var(--mut)}p b{color:var(--ink);font-size:18px;margin-right:4px}.ch{flex:1;min-height:0;overflow:hidden}
  .msg{margin:auto;text-align:center;max-width:30ch}.msg b{display:block}svg{display:block}text{font-size:13px;font-weight:700;text-anchor:middle;fill:#15212a}text.past{fill:var(--ink)}
  .t{fill:none;stroke:var(--ink);stroke-width:3;stroke-linejoin:round}.x{stroke:var(--ink);stroke-width:2}circle{fill:var(--btn);stroke:#fff;stroke-width:3.5}
</style>
