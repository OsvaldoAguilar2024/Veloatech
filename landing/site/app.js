"use strict";
// Vista de ejemplo: el mismo acomodo de casillas que usa la aplicación.
let t = 2710, d = 18.42, n = 4;
const wave = () => Math.sin(t / 9), nf = (v, k = 0) => v.toLocaleString("es-CO", { minimumFractionDigits: k, maximumFractionDigits: k }), two = v => String(v).padStart(2, "0");
const F = [["Velocidad km/h", () => nf(31.4 - 4 * wave(), 1)], ["Cadencia rpm", () => nf(88 - 3 * wave())], ["Potencia 3 s W", () => nf(204 + 38 * wave())], ["Distancia km", () => nf(d, 2)], ["Tiempo", () => two(Math.floor(t / 60)) + ":" + two(t % 60)],
  ["Pulso ppm", () => nf(148 + 6 * wave())], ["Ascenso m", () => "312"], ["Vel. promedio km/h", () => nf(d / t * 3600, 1)], ["Altitud m", () => nf(2641 + 3 * wave())], ["Zona", () => "Z" + (204 + 38 * wave() < 220 ? 4 : 5)]];
const screen = document.getElementById("screen"), nums = document.getElementById("nums");
let cells = [];
function build() {
  const wide = i => n <= 3 || (n < 10 && i < (n % 2 ? 1 : 2)), rows = [];
  let half = false;
  screen.textContent = ""; cells = [];
  F.slice(0, n).forEach(([label], i) => {
    const c = document.createElement("div"), s = document.createElement("small"), b = document.createElement("b"), w = document.createElement("span");
    c.className = "cell" + (wide(i) ? " w" : ""); s.textContent = label; w.append(b); c.append(s, w); screen.append(c); cells.push(b);
    if (wide(i)) rows.push(i ? "1fr" : "1.5fr"); else { if (!half) rows.push("1fr"); half = !half; }
  });
  screen.style.gridTemplateRows = rows.join(" ");
  [...nums.children].forEach((b, i) => b.setAttribute("aria-pressed", i + 1 === n)); paint();
}
function paint() { cells.forEach((b, i) => { const v = F[i][1](); b.textContent = v; b.style.setProperty("--n", Math.max(3, v.replace(/[.,:]/g, "").length + (v.match(/[.,:]/g) || []).length * .5)); }); }
for (let i = 1; i <= 10; i++) { const b = document.createElement("button"); b.type = "button"; b.textContent = i; b.setAttribute("aria-label", i + (i === 1 ? " dato" : " datos")); b.onclick = () => { n = i; build(); }; nums.append(b); }
build();
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(() => { if (!document.hidden) { t++; d += .0087; paint(); } }, 1000);

// El ciclista avanza por el mapa ilustrado.
const ruta = document.getElementById("ruta"), yo = document.getElementById("yo"), largo = ruta.getTotalLength();
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let visible = false, x = largo * .35, antes = 0;
  const mover = h => { if (!visible) return; x += Math.min(h - antes, 60) * .012; antes = h; if (x > largo + 40) x = largo * .15; const d = Math.min(x, largo), p = ruta.getPointAtLength(d); ruta.style.strokeDasharray = `${d} ${largo}`; yo.setAttribute("cx", p.x); yo.setAttribute("cy", p.y); requestAnimationFrame(mover); };
  new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !visible) { visible = true; antes = performance.now(); requestAnimationFrame(mover); } visible = v; }).observe(ruta.ownerSVGElement);
}
