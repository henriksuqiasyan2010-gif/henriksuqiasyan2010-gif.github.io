// Погода: падающий снег, дым снаружи знака, туман над снегом внутри
// и свет, который заливает всё в конце полёта.
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';
import { seeded } from './math.js';
import { SHEETS, sheetZ } from './layers-config.js';
import { laneX } from './path.js';
import { HAZE_GLSL, UNIFORMS_GLSL } from './shared.js';

const SNOW_COUNT = 1500;

/**
 * Снег живёт в коробке, которая едет вместе с камерой: снежинка, вышедшая за
 * край, появляется с другой стороны. Поэтому снега немного, а кажется, что он
 * везде. Всё движение считает видеокарта.
 */
function createSnow(shared) {
  const random = seeded(99);
  const position = new Float32Array(SNOW_COUNT * 3).map(() => random());
  const seed = new Float32Array(SNOW_COUNT * 3).map(() => random());
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 3));

  const points = new Points(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: shared,
      vertexShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        attribute vec3 aSeed;
        varying float vAlpha;
        varying float vSoft;
        varying float vTurn;
        varying vec3 vColor;
        const vec3 BOX = vec3(19.0, 12.0, 17.0);
        void main() {
          vec3 p = position * BOX;
          p.y -= uTime * (0.32 + 0.42 * aSeed.x);
          p.x += uTime * 0.13 + sin(uTime * 0.55 + aSeed.y * 6.28) * 0.28;
          p.z += sin(uTime * 0.4 + aSeed.z * 6.28) * 0.2;
          vec3 middle = uCamera + vec3(0.0, 0.0, -7.6);
          p = mod(p - middle + BOX * 0.5, BOX) - BOX * 0.5 + middle;

          vec4 view = viewMatrix * vec4(p, 1.0);
          float depth = max(-view.z, 0.05);
          float size = 0.022 + 0.05 * aSeed.x * aSeed.x * aSeed.x + 0.012 * aSeed.y;
          float pixels = size * uPixel / depth;
          gl_PointSize = clamp(pixels, 1.2, 0.055 * uPixel);

          // снаружи снег лиловый, внутри знака — белый
          float inside = smoothstep(0.4, -0.4, p.z);
          vec3 outer = mix(vec3(0.47, 0.28, 0.76), vec3(0.76, 0.60, 0.99), aSeed.z);
          vColor = mix(outer, vec3(0.965, 0.935, 1.0), inside);
          vSoft = mix(0.16, 0.9, smoothstep(2.4, 0.7, depth));               // вблизи снежинка не в фокусе
          vTurn = aSeed.y * 3.14;
          vAlpha = smoothstep(0.25, 1.0, depth) * smoothstep(16.0, 11.0, depth) * mix(0.62, 1.0, aSeed.z) * mix(1.0, 0.5, vSoft);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vSoft;
        varying float vTurn;
        varying vec3 vColor;
        void main() {
          // хлопья не идеально круглые, а чуть вытянутые, как на картинке
          vec2 q = gl_PointCoord - 0.5;
          q = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * q;
          float d = length(q * vec2(1.0, 1.32));
          float alpha = smoothstep(0.48, 0.48 - 0.42 * vSoft - 0.05, d) * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor, alpha);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

// Слои дыма и тумана: центр, размер, цвет, плотность, как широко тянется узор.
// Снаружи каждый слой висит в щели между листами бумаги (between), иначе он
// совпал бы с листом по глубине. below — на сколько своих высот слой
// продолжается вниз: на маленьком телефоне знак мельче и видно дальше.
// rise — на сколько приподнять слой на первом широком экране: там низ кадра
// выше, чем на телефоне. Порядок важен: при низком качестве остаются только первые.
const between = (i) => sheetZ(i) + SHEETS.gap * 0.45;
const FOG = [
  { at: [0.4, -4.7, between(18)], size: [30, 6.4], color: '#6a45a8', alpha: 0.92, scale: [1.5, 0.62], drift: 0.006, seed: 0.1, below: 1.5, rise: 2.0 },
  { at: [-5.2, -3.6, -11.6], size: [34, 1.9], color: '#c6a9f4', alpha: 0.62, scale: [1.3, 0.25], drift: 0.008, seed: 0.62, ground: 0.22 },
  { at: [4.4, -1.75, between(9)], size: [17, 4.2], color: '#6a47a6', alpha: 0.6, scale: [0.8, 0.3], drift: -0.007, seed: 0.35, ground: 0.05 },
  { at: [-7, -3.2, -21], size: [54, 3.2], color: '#c0a1f2', alpha: 0.62, scale: [1.9, 0.3], drift: -0.005, seed: 0.8, ground: 0.2 },
  { at: [0.2, -5.6, between(4)], size: [34, 7.0], color: '#5a3894', alpha: 0.85, scale: [1.4, 0.6], drift: 0.009, seed: 0.5, below: 1.5, rise: 1.5 },
  { at: [1.5, -5.0, between(12)], size: [32, 6.6], color: '#54348c', alpha: 0.7, scale: [1.2, 0.6], drift: -0.008, seed: 0.22, below: 1.5, rise: 1.8 },
];

function createFog(shared) {
  const group = new Group();
  const plane = new PlaneGeometry(1, 1);
  FOG.forEach((layer, i) => {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...shared,
        uColor: { value: new Color(layer.color) },
        uShape: { value: [layer.scale[0], layer.scale[1], layer.drift, layer.seed] },
        uAlpha: { value: layer.alpha },
        uGround: { value: layer.ground ?? 0 },
        uBelow: { value: layer.below ?? 0 },
        uRise: { value: layer.rise ?? 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uBelow, uRise, uFogLift;
        varying vec2 vUv;
        varying float vDepth;
        void main() {
          vUv = vec2(uv.x, mix(-uBelow, 1.0, uv.y));
          vec4 world = modelMatrix * vec4(position.x, vUv.y - 0.5, 0.0, 1.0);
          world.y += uRise * uFogLift;
          vec4 view = viewMatrix * world;
          vDepth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        ${HAZE_GLSL}
        uniform vec3 uColor;
        uniform vec4 uShape;
        uniform float uAlpha, uGround;
        varying vec2 vUv;
        varying float vDepth;
        void main() {
          vec2 q = vUv * uShape.xy + uShape.w;
          float big = texture2D(uNoise, q + vec2(uTime * uShape.z, 0.0)).r;
          float small = texture2D(uNoise, q * vec2(2.3, 2.9) + big * 0.18 - vec2(uTime * uShape.z * 1.7, 0.0)).r;
          float smoke = big * 0.68 + small * 0.42;
          // у нижнего края плотно, кверху рвётся на клочья
          float body = smoothstep(1.02, 0.12, vUv.y + (0.5 - smoke) * 0.95);
          float sides = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          // внутри знака туман касается снега: у самой земли он тает, чтобы не было шва
          float ends = max(step(uGround, 0.001), smoothstep(uGround, uGround + 0.24, vUv.y)) * smoothstep(1.0, 0.7, vUv.y);
          float alpha = body * sides * ends * uAlpha * smoothstep(0.3, 2.6, vDepth);
          vec3 color = uColor * (0.45 + 0.68 * smoothstep(0.25, 0.85, smoke));     // светлые и тёмные клочья
          gl_FragColor = vec4(flooded(color), alpha);
        }`,
    });
    const mesh = new Mesh(plane, material);
    mesh.position.set(...layer.at);
    mesh.scale.set(layer.size[0], layer.size[1], 1);
    mesh.renderOrder = 4;
    mesh.userData.order = i;
    group.add(mesh);
  });
  return group;
}

/** Мягкое сияние в конце просеки: когда ёлки расступились, из него приходит свет. */
function createGlow(shared) {
  const z = -34;
  const mesh = new Mesh(
    new PlaneGeometry(44, 30),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: shared,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        varying vec2 vUv;
        void main() {
          float d = length((vUv - 0.5) * vec2(1.0, 1.15)) * 2.0;
          float glow = pow(max(1.0 - d, 0.0), 2.2);
          float rise = smoothstep(0.78, 0.97, uProgress);
          gl_FragColor = vec4(uLight, min(glow * 1.5, 1.0) * rise);
        }`,
    }),
  );
  mesh.position.set(laneX(z), -1.9, z);
  mesh.renderOrder = 3;
  return mesh;
}

export function createWeather(shared) {
  const group = new Group();
  const snow = createSnow(shared);
  const fog = createFog(shared);
  group.add(snow, fog, createGlow(shared));
  return {
    group,
    setQuality: ({ snow: share, fog: layers }) => {
      snow.geometry.setDrawRange(0, Math.round(SNOW_COUNT * share));
      for (const mesh of fog.children) mesh.visible = mesh.userData.order < layers;
    },
  };
}
