import { svelte } from "@sveltejs/vite-plugin-svelte";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// Genera sw.js con la lista exacta de archivos, para que la app abra sin datos.
const offline = (): Plugin => ({
  name: "offline", apply: "build", enforce: "post",
  generateBundle(_, bundle) {
    const files = ["/", "/manifest.webmanifest", "/icon-192.png", ...Object.keys(bundle).filter(f => f.startsWith("assets/")).map(f => "/" + f)];
    const src = readFileSync("src/sw.template.js", "utf8");
    const html = readFileSync("index.html", "utf8");
    const v = createHash("sha256").update(files.join() + src + html).digest("hex").slice(0, 10);
    const main = Object.values(bundle).filter(x => (x.type === "chunk" && x.isEntry) || x.fileName.endsWith(".css")).map(x => "/" + x.fileName);
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version: readFileSync("src/version.ts", "utf8").match(/"(.+)"/)?.[1], files: main }) });
    this.emitFile({ type: "asset", fileName: "sw.js", source: src.replace("__FILES__", JSON.stringify(files)).replace("__VERSION__", v) });
  },
});
export default defineConfig({
  plugins: [svelte(), offline()],
  build: { target: ["chrome90", "safari15"] }, // celulares con el navegador sin actualizar
  server: { proxy: { "/api": "http://localhost:8000", "/admin": "http://localhost:8000", "/panel": "http://localhost:8000", "/privacidad": "http://localhost:8000", "/static": "http://localhost:8000" } },
});
