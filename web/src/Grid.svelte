<script lang="ts">
  import { FIELDS, wideCells, type Ctx } from "./fields"; import Route from "./Route.svelte"; import Trace from "./Trace.svelte"; import CrewList from "./CrewList.svelte"; import Zones from "./Zones.svelte"; import Gauge from "./Gauge.svelte"; import Profile from "./Profile.svelte"; import Podium from "./Podium.svelte"; import Battery from "./Battery.svelte"; import Rival from "./Rival.svelte"; import ClimbView from "./ClimbView.svelte"; import { hrTag, hrBands, cadTag, CAD, speedTop, speedTone, type Tone } from "./gauges";
  let { fields, ctx, track, selected = -1, active = false, onpick, onswap }: { fields: string[]; ctx: Ctx; track: [number, number][]; selected?: number; active?: boolean; onpick?: (i: number) => void; onswap?: (a: number, b: number) => void } = $props();
  const known = $derived(fields.filter(f => FIELDS[f])), wide = $derived(wideCells(known));
  const rows = $derived.by(() => { const r: number[] = []; let half = false; known.forEach((f, i) => { const h = FIELDS[f].h ?? 1; if (wide[i]) { r.push(f === "zones" ? 1.7 : f === "trace" ? 3 : h !== 1 ? h : r.length ? 1 : 1.5); half = false; } else { if (!half) r.push(h); else r[r.length - 1] = Math.max(r[r.length - 1], h); half = !half; } }); return r; });
  const line = $derived(ctx.r ? ctx.r.path.lat.map((a, i) => [a, ctx.r!.path.lon[i]] as [number, number]) : null);
  const plan = $derived(ctx.r?.path.e ? ctx.r.path.e.map((e, i) => ({ d: i * ctx.r!.path.step, e })) : null), avg = $derived(ctx.L.moving > 0 ? ctx.L.dist / ctx.L.moving * 3.6 : null);
  let was: Tone = "";
  const tone = $derived((was = speedTone(ctx.n.speed == null ? null : ctx.n.speed * 3.6, avg, ctx.L.moving, was)));
  let from = $state(-1), over = $state(-1);
  const at = (e: PointerEvent) => Number((document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-i]") as HTMLElement | null)?.dataset.i ?? -1);
  const down = (e: PointerEvent, i: number) => { if (!onpick) return; from = over = i; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (from >= 0) over = at(e); };
  const up = (e: PointerEvent) => { if (from < 0) return; const to = at(e), a = from; from = over = -1; if (to === a) onpick?.(a); else if (to >= 0) onswap?.(a, to); };
</script>
<div class="g" style="grid-template-rows:{rows.map(x => `minmax(0,${x}fr)`).join(" ")};--s:{rows.reduce((a, b) => a + b, 0)}">
  {#each known as id, i (id)}{@const f = FIELDS[id]}{@const v = f.get(ctx)}
    <svelte:element this={onpick ? "button" : "div"} role={onpick ? "button" : undefined} class="c" class:wide={wide[i]} class:sel={selected === i} class:drop={from >= 0 && over === i && over !== from} class:edit={!!onpick} data-i={i}
      onpointerdown={(e: PointerEvent) => down(e, i)} onpointermove={move} onpointerup={up} onpointercancel={() => (from = over = -1)} onkeydown={(e: KeyboardEvent) => { if (onpick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onpick(i); } }}>
      {#if id === "trace"}<div class="fill map">{#if active}<Route {track} live plan={line} />{:else}<Trace {track} />{/if}</div>{:else if id === "crew"}<div class="fill map">{#if active}<Route {track} live plan={line} fit />{:else}<Trace {track} />{/if}</div>{:else if id === "crew_l"}<div class="fill"><CrewList /></div>{:else if id === "zones"}<div class="fill z"><Zones zones={ctx.L.zones} /></div>
      {:else if id === "speed_g"}<div class="fill"><Gauge big v={ctx.n.speed == null ? null : ctx.n.speed * 3.6} text={v} unit="km/h" label="Velocidad" lo={0} hi={speedTop(ctx.L.maxS)} ticks={speedTop(ctx.L.maxS) / 6} mark={avg} {tone} /></div>
      {:else if id === "hr_g"}<div class="fill"><Gauge v={ctx.n.hr} text={v} unit="ppm" label="Frec. cardiaca" lo={ctx.maxHr ? ctx.maxHr / 2 : 40} hi={ctx.maxHr ?? 200} bands={hrBands(ctx.maxHr)} tag={hrTag(ctx.n.hr, ctx.maxHr)} /></div>
      {:else if id === "cad_g"}<div class="fill"><Gauge v={ctx.n.cad} text={v} unit="rpm" label="Cadencia" lo={40} hi={130} bands={CAD} tag={cadTag(ctx.n.cad)} /></div>
      {:else if id === "asc_g"}<div class="asc"><div><small>Ascenso</small><strong>{v}<em>m</em></strong></div><div class="fill">{#if plan}<Profile pts={plan} at={ctx.r!.pos && !ctx.r!.pos.off ? ctx.r!.pos.d : null} done={!ctx.r!.pos || ctx.r!.pos.off} climbs={ctx.r!.path.climbs} total={ctx.r!.path.total} />{:else}<Profile pts={ctx.L.prof ?? []} />{/if}</div></div>
      {:else if id === "podium"}<div class="fill"><Podium /></div>
      {:else if id === "bat"}<Battery b={ctx.n.bat} left={FIELDS.bat_left.get(ctx)} />
      {:else if id === "rival_g"}<div class="fill"><Rival r={ctx.r} /></div>
      {:else if id === "climb"}<div class="fill"><ClimbView r={ctx.r} /></div>
      {:else}<small>{f.label}{id === "speed" && ctx.n.speed != null ? (ctx.n.wheel ? " sensor" : " GPS") : ""}{#if f.unit}<em>{f.unit}</em>{/if}</small><span class="box"><strong style="--n:{Math.max(3, v.replace(/[.,:]/g, "").length + (v.match(/[.,:]/g)?.length ?? 0) * .5)}">{v}</strong></span>{/if}
    </svelte:element>
  {/each}
</div>
<style>
  .g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;height:100%;min-height:0}
  .c{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:4px 8px;min-width:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;color:var(--ink);text-align:center;font-weight:400}
  .wide{grid-column:1/-1}
  small{color:var(--mut);font-size:14px;line-height:1.2;white-space:nowrap}em{font-style:normal;margin-left:5px;opacity:.8}
  .box{flex:1;min-height:0;container-type:size;display:grid;place-items:center}
  strong{font-size:min(98cqh,calc(98cqw / (var(--n) * .64)));line-height:1;font-weight:700}
  .fill{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.fill:not(.map) :global(svg),.map :global(> svg){height:100%;max-height:none;border:0}.c:has(.map){padding:0}.map{align-items:stretch}.map :global(> *){width:100%}.z :global(.z){width:100%;margin:0;gap:2px 10px;font-size:13px}
  .asc{flex:1;min-height:0;display:grid;grid-template-columns:34% minmax(0,1fr);gap:6px;text-align:left}.asc>div:first-child{align-self:center}.asc strong{display:block;font-size:min(40px,10.5cqw);letter-spacing:-.02em}.asc strong em{font-size:.5em;font-weight:600}.g{container-type:inline-size}
  .edit{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}.edit :global(*){pointer-events:none}.sel{outline:3px solid var(--acc);outline-offset:-3px}.drop{background:color-mix(in srgb,var(--acc) 30%,var(--card))}
  /* Navegadores sin medidas por contenedor (Chrome anterior a 105, iPhone anterior a iOS 16): el tamaño se estima con la pantalla. */
  @supports not (width:1cqw){strong{font-size:min(calc((100vh - 235px) / var(--s) - 46px),calc(38vw / (var(--n) * .64)))}.wide strong{font-size:min(calc((100vh - 235px) / var(--s) - 46px),calc(84vw / (var(--n) * .64)))}.edit strong{font-size:min(calc(56vh / var(--s) - 46px),calc(38vw / (var(--n) * .64)))}.asc strong{font-size:min(40px,10.5vw)}}
  @supports not (color:color-mix(in srgb,red,blue)){.drop{background:var(--line)}}
</style>
