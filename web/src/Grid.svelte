<script lang="ts">
  import { FIELDS, wideCells, type Ctx } from "./fields"; import Route from "./Route.svelte"; import Trace from "./Trace.svelte"; import Zones from "./Zones.svelte";
  let { fields, ctx, track, selected = -1, active = false, onpick, onswap }: { fields: string[]; ctx: Ctx; track: [number, number][]; selected?: number; active?: boolean; onpick?: (i: number) => void; onswap?: (a: number, b: number) => void } = $props();
  const known = $derived(fields.filter(f => FIELDS[f])), wide = $derived(wideCells(known));
  const rows = $derived.by(() => { const r: string[] = []; let half = false; known.forEach((f, i) => { if (wide[i]) { r.push(f === "zones" ? "1.7fr" : FIELDS[f].wide ? "3fr" : r.length ? "1fr" : "1.5fr"); half = false; } else { if (!half) r.push("1fr"); half = !half; } }); return r.join(" "); });
  let from = $state(-1), over = $state(-1);
  const at = (e: PointerEvent) => Number((document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-i]") as HTMLElement | null)?.dataset.i ?? -1);
  const down = (e: PointerEvent, i: number) => { if (!onpick) return; from = over = i; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (from >= 0) over = at(e); };
  const up = (e: PointerEvent) => { if (from < 0) return; const to = at(e), a = from; from = over = -1; if (to === a) onpick?.(a); else if (to >= 0) onswap?.(a, to); };
</script>
<div class="g" style="grid-template-rows:{rows}">
  {#each known as id, i (id)}{@const f = FIELDS[id]}{@const v = f.get(ctx)}
    <svelte:element this={onpick ? "button" : "div"} role={onpick ? "button" : undefined} class="c" class:wide={wide[i]} class:sel={selected === i} class:drop={from >= 0 && over === i && over !== from} class:edit={!!onpick} data-i={i}
      onpointerdown={(e: PointerEvent) => down(e, i)} onpointermove={move} onpointerup={up} onpointercancel={() => (from = over = -1)} onkeydown={(e: KeyboardEvent) => { if (onpick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onpick(i); } }}>
      {#if id === "trace"}<div class="fill map">{#if active}<Route {track} live />{:else}<Trace {track} />{/if}</div>{:else if id === "zones"}<div class="fill z"><Zones zones={ctx.L.zones} /></div>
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
  .fill{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.fill :global(svg){height:100%;max-height:none;border:0}.c:has(.map){padding:0}.map{align-items:stretch}.map :global(> *){width:100%}.z :global(.z){width:100%;margin:0;gap:2px 10px;font-size:13px}
  .edit{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}.edit :global(*){pointer-events:none}.sel{outline:3px solid var(--acc);outline-offset:-3px}.drop{background:color-mix(in srgb,var(--acc) 30%,var(--card))}
</style>
