import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";
import { boot } from "./app.svelte";
mount(App, { target: document.getElementById("app")! });
void boot();
if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});
