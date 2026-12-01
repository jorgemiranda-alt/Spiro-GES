import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App"
import { initRouting } from "./lib/routing"

initRouting()

// The site sits behind Cloudflare Access. Once its session expires, the service worker's update check for
// sw.js gets the login redirect and fails quietly, so the cached old build is served forever. Spot that,
// drop the worker and reload: the reload reaches the network, signs in again and loads the latest build.
if (import.meta.env.PROD && navigator.serviceWorker?.controller) {
  fetch("/sw.js", { cache: "no-store", redirect: "manual" }).then(async (r) => {
    if (r.type !== "opaqueredirect") return
    for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister()
    location.reload()
  }).catch(() => {}) // offline: keep the cached app
  // A new build took over (skipWaiting + clientsClaim): reload once so the page runs it instead of the old bundle.
  let reloaded = false
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded) { reloaded = true; location.reload() } })
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
