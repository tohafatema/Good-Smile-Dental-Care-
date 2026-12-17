// Installable app support; Netlify provides HTTPS.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(err => console.warn("App offline support unavailable:", err)));
}
