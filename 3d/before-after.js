// Vorher/Nachher auf dem Lack: links vom Regler matt/verschmutzt, rechts poliert.
// Die Trennlinie liegt im Bild (Bildschirm-X), das Schmutzmuster klebt am Auto (Objekt-Koordinaten).
import { Vector2 } from "three";

export function addBeforeAfter(material) {
  const uniforms = {
    uSplit: { value: 0.5 },          // 0..1 über die Canvas-Breite
    uRes: { value: new Vector2(1, 1) },
    uOn: { value: 0 },               // 0 = Effekt aus (alles poliert)
  };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDirt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDirt = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vDirt;
uniform float uSplit; uniform vec2 uRes; uniform float uOn;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
float baMask(){ // 1 = poliert, 0 = vorher
  float x = gl_FragCoord.x / uRes.x;
  return mix(1.0, smoothstep(uSplit - 0.004, uSplit + 0.004, x), uOn);
}
float dirt(){ // Schmutz: großflächige Schlieren + feine Sprenkel, unten stärker
  vec3 p = vDirt;
  float big = n3(p * 2.2) * 0.6 + n3(p * 6.0) * 0.4;
  float spk = step(0.82, n3(p * 38.0));
  float low = 1.0 - smoothstep(0.15, 0.9, p.y);
  return clamp(big * 0.7 + spk * 0.5 + low * 0.5, 0.0, 1.0);
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float ba = baMask(); float dd = dirt();
vec3 dirtCol = mix(vec3(0.012, 0.011, 0.010), vec3(0.055, 0.048, 0.038), dd * dd);
diffuseColor.rgb = mix(dirtCol, diffuseColor.rgb, ba);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(0.62 + dd * 0.3, roughnessFactor, ba);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(0.0, metalnessFactor, ba);`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
material.clearcoat *= mix(0.0, 1.0, ba);
material.clearcoatRoughness = mix(0.5, material.clearcoatRoughness, ba);`);
  };
  material.customProgramCacheKey = () => "before-after";
  return uniforms;
}

// Bedienelement: ein echtes <input type="range"> über der Fläche (Tastatur + Screenreader),
// optisch als goldene Trennlinie mit Griff.
export function createSlider(host, uniforms, onChange) {
  const wrap = document.createElement("div");
  wrap.className = "ba3d";
  wrap.innerHTML = `
    <span class="ba3d-tag ba3d-before">Vorher</span><span class="ba3d-tag ba3d-after">Nachher</span>
    <span class="ba3d-line" aria-hidden="true"><span class="ba3d-knob"></span></span>
    <input type="range" min="0" max="100" value="50" step="1" aria-label="Vorher/Nachher: Lack vor und nach der Politur vergleichen">`;
  host.parentElement.appendChild(wrap);
  const input = wrap.querySelector("input");

  // Position exakt über der Lackfläche halten
  const place = () => {
    wrap.style.left = host.offsetLeft + "px"; wrap.style.top = host.offsetTop + "px";
    wrap.style.width = host.offsetWidth + "px"; wrap.style.height = host.offsetHeight + "px";
  };
  new ResizeObserver(place).observe(host); place();

  const set = (v) => {
    uniforms.uSplit.value = v / 100;
    wrap.style.setProperty("--pos", v + "%");
    onChange && onChange();
  };
  input.addEventListener("input", () => set(+input.value));
  set(50);

  // Kurzer Hinweis-Schwenk beim ersten Erscheinen (nur einmal)
  let t0 = 0;
  const hint = (now) => {
    if (!t0) t0 = now;
    const k = Math.min(1, (now - t0) / 1600);
    if (input.dataset.touched) return;
    set(Math.round(50 + 20 * Math.sin(k * Math.PI * 2)));
    if (k < 1) requestAnimationFrame(hint); else set(50);
  };
  input.addEventListener("pointerdown", () => (input.dataset.touched = "1"), { once: true });
  input.addEventListener("keydown", () => (input.dataset.touched = "1"), { once: true });
  setTimeout(() => requestAnimationFrame(hint), 900);
  wrap.classList.add("is-on");
  return wrap;
}
