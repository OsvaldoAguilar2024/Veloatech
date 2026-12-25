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

// Pantallas con gráficos, dibujadas como en la aplicación.
const gfx = document.getElementById("gfx"), tabs = document.getElementById("tabs"), note = document.getElementById("tabnote");
const A0 = Math.PI * .86, SP = Math.PI * 1.28, at = (c, y, r, f) => [c + r * Math.cos(A0 + SP * f), y + r * Math.sin(A0 + SP * f)].map(v => +v.toFixed(1));
const arc = (c, y, r, a, b, col, w) => `<path d="M${at(c, y, r, a)}A${r} ${r} 0 ${(b - a) * SP > Math.PI ? 1 : 0} 1 ${at(c, y, r, b)}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
const mark = (c, y, r, w, f) => `<path d="M${at(c, y, r + w, f)}L${at(c, y, r - w, f)}" stroke="#1a252d" stroke-width="10"/><path d="M${at(c, y, r + w, f)}L${at(c, y, r - w, f)}" stroke="#fff" stroke-width="5"/>`;
const txt = (x, y, s, v, c = "#fff", b = 700) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${b}" fill="${c}" text-anchor="middle">${v}</text>`, G = "#a5b5c0";
const speedo = v => { let k = ""; for (let i = 0; i <= 60; i += 10) { const p = at(187, 172, 161, i / 60); k += txt(p[0], p[1] + 5, 16, i, G, 500); } return `<svg viewBox="0 0 374 262" aria-hidden="true">${arc(187, 172, 134, 0, 1, "#34434e", 22)}${arc(187, 172, 134, 0, v / 60, "#12e0f8", 22)}${mark(187, 172, 134, 14, 24.5 / 60)}${k}${txt(187, 204, 100, nf(v, 1))}${txt(187, 246, 20, "Velocidad km/h", G, 500)}</svg>`; };
const dial = (v, unit, name, lo, hi, z) => { let from = lo, s = "", tag = z[0]; z.forEach(([to, c], i) => { s += arc(92, 90, 74, (from - lo) / (hi - lo) + (i ? .008 : 0), (to - lo) / (hi - lo) - (i < z.length - 1 ? .008 : 0), c, 15); if (v >= from) tag = z[i]; from = to; }); return `<svg viewBox="0 0 184 192" aria-hidden="true">${s}${mark(92, 90, 74, 10, (v - lo) / (hi - lo))}${txt(92, 108, 54, nf(v))}${txt(92, 128, 15, unit, G, 500)}<rect x="30" y="138" width="124" height="27" rx="6" fill="${tag[3] || tag[1]}"/>${txt(92, 157, 16, tag[2])}${txt(92, 184, 16, name, G, 500)}</svg>`; };
const HR = [[108, "#7b8a96", "Z1 suave"], [126, "#2f7fe0", "Z2 fondo"], [144, "#2f8a3f", "Z3 ritmo"], [162, "#d2620a", "Z4 fuerte"], [180, "#c62828", "Z5 máximo"]], CA = [[75, "#e0a100", "Baja", "#8a6200"], [100, "#2f8a3f", "Buen ritmo"], [130, "#e0a100", "Alta", "#8a6200"]];
const num = (l, v) => `<div class="cell"><small>${l}</small><span><b style="--n:${Math.max(3, v.replace(/[.,:]/g, "").length + (v.match(/[.,:]/g) || []).length * .5)}">${v}</b></span></div>`, big = h => `<div class="cell g w">${h}</div>`, half = h => `<div class="cell g">${h}</div>`;
const slope = g => g < 3 ? "#7fae86" : g < 5 ? "#3f9e4d" : g < 8 ? "#e0b100" : g < 11 ? "#e8730c" : "#c62828", GR = [4, 6, 5, 8, 9, 7, 11, 12, 8, 6, 9, 5], KM = GR.length / 2, high = k => { let h = 0; GR.forEach((g, i) => { h += g * 5 * Math.min(1, Math.max(0, k * 2 - i)); }); return h; };
const hill = () => { const y = e => 104 - e * .27, p = Array.from({ length: 41 }, (_, i) => { const q = i / 40; return [i * 5.5 + 6, 60 + 230 / (1 + Math.exp(-(q - .36) * 14)) - 90 * Math.exp(-(((q - .66) / .11) ** 2))]; }), l = p.map(q => q[0] + " " + y(q[1]).toFixed(1)).join("L"), e = p[40]; return `<svg viewBox="0 0 354 112" aria-hidden="true"><text x="10" y="36" font-size="18" fill="${G}">Ascenso</text><text x="10" y="80" font-size="42" font-weight="700" fill="#fff">312<tspan font-size="20"> m</tspan></text><g transform="translate(116)"><path d="M${l}L226 112L6 112Z" fill="#175260"/><path d="M${l}" fill="none" stroke="#12e0f8" stroke-width="3.500"/><circle cx="${e[0]}" cy="${y(e[1])}" r="7" fill="#0a68e8" stroke="#fff" stroke-width="3"/></g></svg>`; };
let kmUp = 2.4;
const climb = () => { const X = k => 10 + 354 * k / KM, Y = k => 236 - high(k) * .39; let s = "", l = "M" + X(0) + " " + Y(0); GR.forEach((g, i) => { const a = i / 2, b = a + .5, past = b <= kmUp; s += `<path d="M${X(a)} 262V${Y(a)}L${X(b)} ${Y(b)}V262Z" fill="${slope(g)}" opacity="${past ? .35 : 1}"/>` + txt(X(a + .25), 254, 15, g, past || g >= 11 || (g >= 3 && g < 5) ? "#fff" : "#15212a"); l += `L${X(b)} ${Y(b)}`; }); return `<svg viewBox="0 0 374 270" aria-hidden="true"><text x="10" y="28" font-size="22" font-weight="700" fill="#fff">Subida 1 de 2</text><text x="10" y="52" font-size="17" fill="${G}">6,0 km al 7,5 %</text>${s}<path d="${l}" fill="none" stroke="#fff" stroke-width="3"/><path d="M${X(kmUp)} ${Y(kmUp) - 30}V262" stroke="#fff" stroke-width="2"/><circle cx="${X(kmUp)}" cy="${Y(kmUp)}" r="10" fill="#0a68e8" stroke="#fff" stroke-width="4"/></svg>`; };
const VIEWS = [
  ["OATech", "Datos de ejemplo. Funciona solo con el GPS del celular. La marca blanca es tu promedio.", "2.1fr 1fr 1.1fr 1fr", () => big(speedo(29.6 - 5 * wave())) + num("Distancia km", nf(d, 2)) + num("Tiempo", two(Math.floor(t / 60)) + ":" + two(t % 60)) + big(hill()) + num("Vel. promedio km/h", nf(d / t * 3600, 1)) + num("Hora", "07:45")],
  ["Sensores", "Datos de ejemplo. Con banda de frecuencia cardiaca y sensor de cadencia Bluetooth.", "2.1fr 1.5fr 1fr", () => big(speedo(29.6 - 5 * wave())) + half(dial(147 + 13 * wave(), "ppm", "Frec. cardiaca", 90, 180, HR)) + half(dial(84 - 14 * wave(), "rpm", "Cadencia", 40, 130, CA)) + num("Distancia km", nf(d, 2)) + num("Ascenso m", "312")],
  ["Subida", "Datos de ejemplo. Se abre sola al empezar una montaña de la ruta que cargaste.", "2.4fr 1fr 1fr 1fr", () => { const v = 11.4 - wave(), left = KM - kmUp, s = left / v * 3600; return big(climb()) + num("Falta cima km", nf(left, 1)) + num("Falta subir m", nf(high(KM) - high(kmUp))) + num("Pendiente %", nf(GR[Math.min(GR.length - 1, Math.floor(kmUp * 2))])) + num("Velocidad km/h", nf(v, 1)) + num("Cima en", two(Math.floor(s / 60)) + ":" + two(Math.floor(s % 60))) + num("Pulso ppm", nf(162 + 5 * wave())); }],
];
let view = 0;
const draw = () => { gfx.style.gridTemplateRows = VIEWS[view][2].replace(/(\S+fr)/g, "minmax(0,$1)"); gfx.innerHTML = VIEWS[view][3](); };
const show = i => { view = i; [...tabs.children].forEach((b, k) => b.setAttribute("aria-pressed", k === i)); note.textContent = VIEWS[i][1]; draw(); };
VIEWS.forEach(([name], i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.onclick = () => show(i); tabs.append(b); });
show(0);

// Altimetría de la ruta de ejemplo.
const slim = matchMedia("(max-width: 820px)");
function alti() {
  const W = slim.matches ? 420 : 1080, fs = slim.matches ? 13 : 20, svg = document.getElementById("alti");
  const R = [[1, 0], [.5, 4], [.5, 6], [.5, 9], [.5, 7], [.5, 11], [.5, 12], [.5, 8], [.5, 5], [1, -1], [1.8, -6], [.8, 0], [.4, 6], [.4, 9], [.4, 8], [.6, 0]], total = R.reduce((a, r) => a + r[0], 0);
  let x = 0, h = 0, o = "", l = "M0 262"; const X = k => k / total * W, Y = e => 262 - e * .66;
  for (const [km, g] of R) { const h2 = h + km * g * 10; o += `<path d="M${X(x)} 300V${Y(h)}L${X(x + km)} ${Y(h2)}V300Z" fill="${g >= 3 ? slope(g) : "color-mix(in srgb,var(--lc) 24%,transparent)"}"/>`; if (g >= 3) o += `<text x="${X(x + km / 2)}" y="290" font-size="${fs}" font-weight="700" text-anchor="middle" fill="${g >= 11 || g < 5 ? "#fff" : "#15212a"}">${g}</text>`; x += km; h = h2; l += `L${X(x)} ${Y(h)}`; }
  svg.setAttribute("viewBox", `0 0 ${W} 300`); svg.innerHTML = o + `<path d="${l}" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>`;
}
alti(); slim.addEventListener("change", alti);
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(() => { if (!document.hidden) { t++; d += .0087; paint(); kmUp += .012; if (kmUp > KM - .05) kmUp = .3; draw(); } }, 1000);

// El ciclista avanza por el mapa ilustrado.
const ruta = document.getElementById("ruta"), yo = document.getElementById("yo"), largo = ruta.getTotalLength();
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let visible = false, x = largo * .35, antes = 0;
  const mover = h => { if (!visible) return; x += Math.min(h - antes, 60) * .012; antes = h; if (x > largo + 40) x = largo * .15; const d = Math.min(x, largo), p = ruta.getPointAtLength(d); ruta.style.strokeDasharray = `${d} ${largo}`; yo.setAttribute("cx", p.x); yo.setAttribute("cy", p.y); requestAnimationFrame(mover); };
  new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !visible) { visible = true; antes = performance.now(); requestAnimationFrame(mover); } visible = v; }).observe(ruta.ownerSVGElement);
}

// Muestra de la voz: usa la misma voz del celular que la aplicación.
{
  const boton = document.getElementById("oir"), nota = document.getElementById("oirn"), li = [...document.querySelectorAll("#dice li")], S = window.speechSynthesis;
  S?.getVoices();
  let turno = 0;
  const fin = () => { turno++; li.forEach((x, k) => x.classList.toggle("on", !k)); boton.textContent = "Escuchar un ejemplo"; };
  boton.onclick = () => {
    if (boton.textContent === "Detener") { S.cancel(); return fin(); }
    const orden = ["es-co", "es-us", "es-419", "es-mx"], peso = v => { const i = orden.indexOf(v.lang.toLowerCase().replace("_", "-")); return (i < 0 ? 9 : i) + (v.localService ? 0 : 20); };
    const voz = (S?.getVoices() ?? []).filter(v => /^es([-_]|$)/i.test(v.lang)).sort((a, b) => peso(a) - peso(b))[0];
    if (!S || (!voz && S.getVoices().length)) { nota.textContent = "Este navegador no tiene voz en español. En la aplicación sonaría un tono con el aviso en pantalla."; return; }
    S.cancel(); const mio = ++turno; boton.textContent = "Detener";
    const decir = i => { if (mio !== turno) return; li.forEach((x, k) => x.classList.toggle("on", k === i)); if (i >= li.length) return fin(); const u = new SpeechSynthesisUtterance(li[i].textContent); if (voz) u.voice = voz; u.lang = voz ? voz.lang.replace("_", "-") : "es-US"; u.onend = () => setTimeout(decir, 350, i + 1); u.onerror = () => { if (mio === turno) fin(); }; S.speak(u); };
    decir(0);
  };
}
