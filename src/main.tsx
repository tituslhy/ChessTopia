import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { saveForOffline } from "./lib/engines";
import { wakeSound } from "./lib/sound";
import { getState } from "./lib/store";
import { startSyncing } from "./lib/sync";
import { applyRoom } from "./lib/themes";
import "./app.css";

applyRoom(getState().style.room, getState().settings.mode)();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

wakeSound();
if (import.meta.env.PROD) startSyncing();
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  window.addEventListener("load", () => void sw.register("/sw.js"));
  // Only pages the service worker already looks after get their downloads saved.
  const save = () => void saveForOffline().catch(() => {});
  if (sw.controller) save();
  else sw.addEventListener("controllerchange", save, { once: true });
  void navigator.storage?.persist?.();
}
