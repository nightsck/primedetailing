// Einstieg: lädt die gewählte Szene erst nach dem ersten Paint.
// Fallbacks: reduzierte Bewegung → statisches Bild, kein WebGL → bisherige Lack-Grafik.
const host = document.querySelector(".lacquer[data-hero3d]");

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}

async function start() {
  if (!host) return;
  const param = new URLSearchParams(location.search).get("3d");
  const variant = param || host.dataset.hero3d;
  if (!variant || variant === "aus") return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { host.classList.add("is-static"); return; }
  if (!hasWebGL()) return;
  host.classList.add("is-3d");
  try {
    if (variant === "b") (await import("./scene-wave.js")).init(host);
    else await (await import("./scene-car.js")).init(host, host.dataset.model);
  } catch (e) {
    host.classList.remove("is-3d", "is-3d-ready");
    host.querySelector(".hero3d-canvas")?.remove();
    console.warn("3D-Hero deaktiviert:", e);
  }
}

// Erst nach dem Laden der Seite, im Leerlauf und wenn die Fläche (fast) sichtbar ist.
// Am Handy liegt sie unter dem ersten Bildschirm → three.js wird erst beim Scrollen geladen.
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
const whenVisible = () => {
  if (!host) return;
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); idle(start, { timeout: 1500 }); }
  }, { rootMargin: "200px" });
  io.observe(host);
};
if (document.readyState === "complete") whenVisible();
else addEventListener("load", whenVisible, { once: true });
