// Variante B: abstrakte, spiegelnde Lackfläche (sanfte Welle) mit Gold-Lichtreflex, der der Maus folgt.
import { Scene, Mesh, PlaneGeometry, MeshPhysicalMaterial, PointLight, DirectionalLight, Color } from "three";
import { isMobile, createRenderer, studioEnvironment, createCamera, bindResize, createInput, startLoop, reveal } from "./core.js";

export async function init(host) {
  const renderer = createRenderer(host);
  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = createCamera(32);

  const SEG = isMobile ? 72 : 150;
  const geo = new PlaneGeometry(14, 16, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);

  const mat = new MeshPhysicalMaterial({
    color: 0x030304, metalness: 0.6, roughness: 0.3,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.1,
  });
  const surface = new Mesh(geo, mat);
  scene.add(surface);

  // Gold-Licht, das der Maus folgt, plus weiches Kantenlicht
  const gold = new PointLight(new Color(0xe6b94e), 9, 7, 1.8);
  gold.position.set(0, 1.2, 0); scene.add(gold);
  const key = new DirectionalLight(0xffffff, 0.5); key.position.set(-2, 5, -3); scene.add(key);

  bindResize(host, renderer, camera, (w, h) => {
    const portrait = h > w;
    camera.position.set(0, portrait ? 5.2 : 3.6, portrait ? 5.4 : 6.2);
    camera.lookAt(0, 0, -0.4);
  });

  // Höhe: zwei überlagerte, sehr langsame Wellen + ein „Karosserie-Kamm“
  const height = (x, z, t) =>
    0.32 * Math.sin(x * 0.55 + t * 0.35) * Math.cos(z * 0.38 - t * 0.25) +
    0.14 * Math.sin((x + z) * 0.9 - t * 0.5) +
    0.45 * Math.exp(-((z + 0.6 - 0.35 * Math.sin(x * 0.4)) ** 2) * 1.4);

  const input = createInput(host);
  let t = 0;
  startLoop(host, (dt) => {
    input.update(0.05);
    t += dt;
    const a = pos.array;
    for (let i = 0; i < a.length; i += 3) a[i + 1] = height(base[i], base[i + 2], t);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    gold.position.set(input.x * 3.2, 1.7 + (1 - input.scroll) * 0.4, input.y * 2.6 + 0.6);
    surface.rotation.y = input.x * 0.06;
    renderer.render(scene, camera);
  });
  reveal(host);
}
