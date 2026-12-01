// Variante A: Auto-Modell, schwarzer Lack mit Gold-Reflexen, dreht sich langsam.
import {
  Scene, Group, Box3, Vector3, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture,
  MeshPhysicalMaterial, DirectionalLight, Color,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { addBeforeAfter, createSlider } from "./before-after.js";
import { isMobile, createRenderer, studioEnvironment, createCamera, bindResize, createInput, startLoop, reveal } from "./core.js";

const PAINT = /^Paint/;

// Weicher Bodenschatten als Textur (statt Echtzeit-Schatten)
function contactShadow(len, wid) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(0,0,0,0.85)"); grd.addColorStop(0.55, "rgba(0,0,0,0.45)"); grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(wid * 1.5, len * 1.25), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
  return m;
}

export async function init(host, modelUrl) {
  const renderer = createRenderer(host);
  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 1.0;
  const camera = createCamera(isMobile ? 26 : 30);

  // Ein gerichtetes Licht für Kanten (keine Schatten)
  const key = new DirectionalLight(new Color(0xfff4e0), 1.2); key.position.set(-3, 6, 4); scene.add(key);
  const rim = new DirectionalLight(new Color(0xd4a43a), isMobile ? 0 : 1.6); rim.position.set(4, 2, -5); scene.add(rim);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(modelUrl);
  const car = gltf.scene;

  // Lack: tiefschwarz mit Klarlack
  const paint = new MeshPhysicalMaterial({
    color: 0x040405, metalness: 0.55, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 1.25,
  });
  const vn = new URLSearchParams(location.search).get("vn");
  const withBA = vn ? vn === "1" : host.dataset.ba === "1";
  const ba = withBA ? addBeforeAfter(paint) : null;
  car.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material?.name || "";
    if (PAINT.test(name)) o.material = paint;
    else if (/Rim/.test(name)) { o.material = o.material.clone(); o.material.color = new Color(0x1a1a1c); o.material.metalness = 1; o.material.roughness = 0.25; }
    if (o.material?.name === "Glass") { o.material = o.material.clone(); o.material.color = new Color(0x050607); }
  });

  // Zentrieren, auf Boden stellen
  const box = new Box3().setFromObject(car), size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  car.position.set(-center.x, -box.min.y, -center.z);
  const rig = new Group(); rig.add(car); rig.add(contactShadow(size.z, size.x));
  scene.add(rig);

  // Kamera: Auto füllt die Breite, leicht von oben
  const radius = Math.max(size.x, size.z) * 0.5;
  bindResize(host, renderer, camera, (w, h) => {
    const aspect = w / h;
    const vfov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    // Auto (Länge, da es sich dreht) soll ca. 92 % der Breite füllen
    const fill = isMobile ? 0.72 : 0.95;
    const dist = (radius / Math.tan(hfov / 2)) / fill + radius * 0.1;
    camera.position.set(0, size.y * 0.5 + dist * 0.2, dist);
    camera.lookAt(0, size.y * 0.42, 0);
    // Bild nach oben schieben, weil unten das Preisschild liegt
    const shift = isMobile ? 0.0 : 0.16;
    camera.setViewOffset(w, h, 0, h * shift, w, h);
    if (ba) ba.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  });
  if (ba) { ba.uOn.value = 1; createSlider(host, ba); }

  const input = createInput(host);
  let angle = -0.6;
  startLoop(host, (dt) => {
    input.update(0.06);
    angle += dt * (ba ? 0.05 : 0.12);                     // langsame Drehung (beim Vergleich langsamer)
    rig.rotation.y = angle + input.x * 0.35 + input.scroll * 1.2;
    rig.rotation.x = input.y * 0.04;
    rim.position.x = 4 + input.x * 3;                    // Gold-Kante wandert mit der Maus
    renderer.render(scene, camera);
  });
  reveal(host);
}
