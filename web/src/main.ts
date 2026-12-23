import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";
import { boot } from "./app.svelte"; import { checkVersion } from "./update.svelte";
mount(App, { target: document.getElementById("app")! });
void boot(); void checkVersion();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void checkVersion(); });
if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});
