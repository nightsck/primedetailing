// Gemeinsame Basis für die Hero-Szenen: Renderer, Studio-Umgebung, Loop.
// Alles lokal, keine externen Requests.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  BoxGeometry, PlaneGeometry, Mesh, MeshBasicMaterial, BackSide, Color,
} from "three";

export const isMobile = matchMedia("(max-width: 959px), (pointer: coarse)").matches;

export function createRenderer(host) {
  const renderer = new WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const c = renderer.domElement;
  c.className = "hero3d-canvas";
  c.setAttribute("aria-hidden", "true");
  host.appendChild(c);
  return renderer;
}

// Studio-Umgebung: dunkler Raum mit weißen Softboxen oben und goldenen Streifen seitlich.
// Daraus entstehen die Reflexe im Lack (ohne HDR-Datei).
export function studioEnvironment(renderer) {
  const env = new Scene();
  env.background = new Color(0x050506);
  const room = new Mesh(new BoxGeometry(20, 10, 20), new MeshBasicMaterial({ color: 0x0a0b0c, side: BackSide }));
  room.position.y = 4;
  env.add(room);
  const box = (w, h, color, intensity, x, y, z, rx = 0, ry = 0) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensity) }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
  };
  // Haupt-Softbox von oben (langer Streifen → typischer Lack-Highlight)
  box(10, 1.4, 0xffffff, 3.2, 0, 8.9, 0, Math.PI / 2);
  box(10, 0.5, 0xffffff, 2.0, 0, 8.9, 2.6, Math.PI / 2);
  // Gold-Streifen links/rechts und hinten
  box(1.2, 4.5, 0xd4a43a, 5.0, -9.9, 3, -2, 0, Math.PI / 2);
  box(0.8, 3.5, 0xe6b94e, 4.0, 9.9, 2.5, 3, 0, -Math.PI / 2);
  box(6, 0.35, 0xd4a43a, 3.0, 0, 1.8, -9.9);
  // kühles Fülllicht von vorn (sehr schwach)
  box(8, 2, 0x9fc4dc, 0.35, 0, 3, 9.9, 0, Math.PI);
  const pmrem = new PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  return rt.texture;
}

export function createCamera(fov = 30) {
  return new PerspectiveCamera(fov, 1, 0.1, 100);
}

// Größe an das Elternelement koppeln (Canvas ist absolut positioniert → kein CLS)
export function bindResize(host, renderer, camera, onResize) {
  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    onResize && onResize(w, h);
  };
  new ResizeObserver(fit).observe(host);
  fit();
}

// Zeiger relativ zur Showcase (-1..1), sanft gefiltert; Scroll-Fortschritt des Heros (0..1)
export function createInput(host) {
  const s = { x: 0, y: 0, tx: 0, ty: 0, scroll: 0 };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const r = host.getBoundingClientRect();
    s.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    s.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  }, { passive: true });
  const onScroll = () => {
    const r = host.getBoundingClientRect();
    s.scroll = Math.max(0, Math.min(1, 1 - (r.bottom / (innerHeight + r.height))));
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  s.update = (k) => { s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; };
  return s;
}

// Render-Loop: pausiert, wenn Hero nicht sichtbar oder Tab im Hintergrund.
// Mobil max. 30 fps.
export function startLoop(host, frame) {
  let visible = true, raf = 0, last = performance.now(), acc = 0;
  const minDt = isMobile ? 1 / 30 : 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt;
    if (acc < minDt) return;
    frame(acc, now / 1000); acc = 0;
  };
  const run = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? run() : stop(); }).observe(host);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : run()));
  run();
}

// Canvas einblenden, sobald der erste Frame steht
export function reveal(host) {
  requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add("is-3d-ready")));
}
