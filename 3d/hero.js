// Einstieg: lädt die gewählte Szene erst nach dem ersten Paint.
// Fallbacks: reduzierte Bewegung → statisches Bild, kein WebGL → bisherige Lack-Grafik.
const host = document.querySelector(".lacquer[data-hero3d]");

// WebGL nur mit echter Grafikkarte. Software-Rendering (SwiftShader, llvmpipe – z. B. alte PCs,
// Remote-Desktop, Lighthouse/PageSpeed) würde jeden Frame auf der CPU rechnen → Lack-Grafik bleibt.
function hasFastWebGL(allowSoftware) {
  try {
    const c = document.createElement("canvas");
    const opts = { failIfMajorPerformanceCaveat: !allowSoftware };
    const gl = c.getContext("webgl2", opts) || c.getContext("webgl", opts);
    if (!gl) return false;
    if (allowSoftware) return true;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch { return false; }
}

// Standbild statt Animation (vorher gerendert, siehe README)
function showPoster(variant) {
  const img = new Image();
  img.className = "poster"; img.alt = ""; img.decoding = "async";
  img.onload = () => host.classList.add("is-static");
  img.src = `/assets/3d/poster-${variant}.webp`;
  host.appendChild(img);
}

async function start() {
  if (!host) return;
  const q = new URLSearchParams(location.search);
  const param = q.get("3d");
  const variant = param || host.dataset.hero3d;
  if (!variant || variant === "aus") return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { showPoster(variant); return; }
  if (!hasFastWebGL(q.has("sw"))) return;   // ?sw = Software-Rendering erlauben (nur zum Testen)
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
