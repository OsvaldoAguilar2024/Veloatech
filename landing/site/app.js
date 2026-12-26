"use strict";
const nf = (v, k = 0) => v.toLocaleString("es-CO", { minimumFractionDigits: k, maximumFractionDigits: k });
// Capturas reales de la aplicación con 1 a 10 datos.
const datos = document.getElementById("datos"), nums = document.getElementById("nums");
const ver = n => { datos.src = `foto/datos-${n}.webp`; datos.alt = `Pantalla real de VelOAtech con ${n} ${n === 1 ? "dato" : "datos"}`; [...nums.children].forEach((b, i) => b.setAttribute("aria-pressed", i + 1 === n)); };
for (let i = 1; i <= 10; i++) { const b = document.createElement("button"); b.type = "button"; b.textContent = i; b.setAttribute("aria-label", i + (i === 1 ? " dato" : " datos")); b.setAttribute("aria-pressed", i === 7); b.onclick = () => ver(i); nums.append(b); }

// Tacómetro, dibujado como en la aplicación.
const A0 = Math.PI * .86, SP = Math.PI * 1.28, at = (c, y, r, f) => [c + r * Math.cos(A0 + SP * f), y + r * Math.sin(A0 + SP * f)].map(v => +v.toFixed(1));
const arc = (c, y, r, a, b, col, w) => `<path d="M${at(c, y, r, a)}A${r} ${r} 0 ${(b - a) * SP > Math.PI ? 1 : 0} 1 ${at(c, y, r, b)}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
const mark = (c, y, r, w, f) => `<path d="M${at(c, y, r + w, f)}L${at(c, y, r - w, f)}" stroke="#1a252d" stroke-width="10"/><path d="M${at(c, y, r + w, f)}L${at(c, y, r - w, f)}" stroke="#fff" stroke-width="5"/>`;
const txt = (x, y, s, v, c = "#fff", b = 700) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${b}" fill="${c}" text-anchor="middle">${v}</text>`, G = "#a5b5c0";
const speedo = v => { let k = ""; for (let i = 0; i <= 60; i += 10) { const p = at(187, 172, 161, i / 60); k += txt(p[0], p[1] + 5, 16, i, G, 500); } return `<svg viewBox="0 0 374 262" aria-hidden="true">${arc(187, 172, 134, 0, 1, "#34434e", 22)}${arc(187, 172, 134, 0, v / 60, "#12e0f8", 22)}${mark(187, 172, 134, 14, 24.5 / 60)}${k}${txt(187, 204, 100, nf(v, 1))}${txt(187, 246, 20, "Velocidad km/h", G, 500)}</svg>`; };
const slope = g => g < 3 ? "#7fae86" : g < 5 ? "#3f9e4d" : g < 8 ? "#e0b100" : g < 11 ? "#e8730c" : "#c62828";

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

// El ciclista avanza por el mapa real de la subida a Patios (OpenStreetMap).
const ruta = document.getElementById("ruta"), yo = document.getElementById("yo"), plano = document.getElementById("plano"), largo = ruta.getTotalLength();
{
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), DE = 150, A = largo - 60;
  const pon = d => {
    const p = ruta.getPointAtLength(d), km = 2.47 + d * .00238; // 2,38 m por píxel
    plano.setAttribute("transform", `translate(${lim(125 - p.x, -750, 0).toFixed(2)} ${lim(150 - p.y, -485, 0).toFixed(2)})`);
    plano.style.opacity = lim(Math.min(d - DE, A - d) / 14, 0, 1);
    ruta.style.strokeDasharray = `${d} ${largo}`; yo.setAttribute("cx", p.x); yo.setAttribute("cy", p.y);
    document.getElementById("mkm").textContent = nf(km, 2); document.getElementById("malt").textContent = nf(2650 + km * 57);
  };
  let visible = false, x = largo * .4, antes = 0; pon(x);
  const mover = h => { if (!visible) return; x += Math.min(h - antes, 60) * .016; antes = h; if (x > A) x = DE; pon(x); requestAnimationFrame(mover); };
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !visible) { visible = true; antes = performance.now(); requestAnimationFrame(mover); } visible = v; }).observe(ruta.ownerSVGElement);
}

// La vía avanza solo cuando se ve, para no gastar batería ni datos de más.
const calma = matchMedia("(prefers-reduced-motion: reduce)").matches, via = document.getElementById("via");
let aLaVista = false;
new IntersectionObserver(e => { aLaVista = e[0].isIntersecting; if (calma) return; aLaVista ? via.play().catch(() => {}) : via.pause(); }, { rootMargin: "80px" }).observe(via);

// Muestra de la voz: usa la misma voz del celular que la aplicación.
{
  const boton = document.getElementById("oir"), nota = document.getElementById("oirn"), li = [...document.querySelectorAll("#dice li")], img = [...document.querySelectorAll("#avisos img")], S = window.speechSynthesis;
  S?.getVoices();
  let turno = 0, cual = 0, hablando = false;
  const pon = i => { cual = i; li.forEach((x, k) => x.classList.toggle("on", k === i)); img.forEach((x, k) => x.classList.toggle("on", k === i)); };
  if (!calma) setInterval(() => { if (aLaVista && !hablando && !document.hidden) pon((cual + 1) % li.length); }, 3600); // En silencio también se ven todos los avisos.
  const fin = () => { turno++; hablando = false; boton.textContent = "Escuchar un ejemplo"; };
  boton.onclick = () => {
    if (boton.textContent === "Detener") { S.cancel(); return fin(); }
    const orden = ["es-co", "es-us", "es-419", "es-mx"], peso = v => { const i = orden.indexOf(v.lang.toLowerCase().replace("_", "-")); return (i < 0 ? 9 : i) + (v.localService ? 0 : 20); };
    const voz = (S?.getVoices() ?? []).filter(v => /^es([-_]|$)/i.test(v.lang)).sort((a, b) => peso(a) - peso(b))[0];
    if (!S || (!voz && S.getVoices().length)) { nota.textContent = "Este navegador no tiene voz en español. En la aplicación sonaría un tono y verías el aviso en grande."; return; }
    S.cancel(); const mio = ++turno; hablando = true; boton.textContent = "Detener";
    const decir = i => { if (mio !== turno) return; if (i >= li.length) return fin(); pon(i); const u = new SpeechSynthesisUtterance(li[i].textContent); if (voz) u.voice = voz; u.lang = voz ? voz.lang.replace("_", "-") : "es-US"; u.onend = () => setTimeout(decir, 350, i + 1); u.onerror = () => { if (mio === turno) fin(); }; S.speak(u); };
    decir(0);
  };
}
