/** Fuentes de las imágenes y envío del archivo desde el celular. */
import { say } from "./app.svelte";
import italic from "./fonts/exo-2-latin-wght-italic.woff2?url"; import normal from "./fonts/exo-2-latin-wght-normal.woff2?url";
let ready: Promise<unknown> | null = null;
export const exo = () => (ready ??= Promise.all([new FontFace("Exo", `url(${italic})`, { weight: "100 900", style: "italic" }), new FontFace("Exo", `url(${normal})`, { weight: "100 900" })].map(async f => document.fonts.add(await f.load()))).catch(() => { ready = null; }));
export const canSend = !!navigator.canShare?.({ files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] });
export function save(file: File) { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); say("Imagen guardada en tu celular"); }
export async function send(file: File, text: string) { if (!canSend) return save(file); try { await navigator.share({ files: [file], text }); } catch (e) { if ((e as Error).name !== "AbortError") save(file); } }
