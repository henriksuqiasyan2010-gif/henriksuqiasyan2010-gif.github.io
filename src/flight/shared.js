// Общие вещи для всех частей 3D-сцены: шум, сборка геометрии из массивов
// и куски шейдеров, которые нужны везде.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  Vector3,
} from 'three';
import { COLORS } from '../config.js';
import { lerp, seeded, smoothstep } from './math.js';

/** Собирает геометрию из обычных массивов: { position: [..], aTone: [..] }. */
export function geometryFrom(attributes, index) {
  const geometry = new BufferGeometry();
  const count = attributes.position.length / 3;
  for (const [name, values] of Object.entries(attributes)) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), values.length / count));
  }
  if (index) geometry.setIndex(index);
  return geometry;
}

/**
 * Бесшовная текстура шума. Из неё сделаны туман, облака и зерно бумаги.
 * Считаем её один раз при старте, чтобы ничего не скачивать.
 */
function createNoise(size = 256) {
  const random = seeded(11);
  const sum = new Float32Array(size * size);
  let amplitude = 1;
  for (let cells = 4; cells <= 64; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, random);
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)];
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells;
      const y0 = Math.floor(gy);
      const fy = smoothstep(0, 1, gy - y0);
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells;
        const x0 = Math.floor(gx);
        const fx = smoothstep(0, 1, gx - x0);
        const top = lerp(at(x0, y0), at(x0 + 1, y0), fx);
        const bottom = lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), fx);
        sum[y * size + x] += lerp(top, bottom, fy) * amplitude;
      }
    }
    amplitude *= 0.52;
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of sum) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const bytes = Uint8Array.from(sum, (v) => ((v - min) / (max - min)) * 255);
  const texture = new DataTexture(bytes, size, size, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Величины, общие для всех материалов. Меняются один раз за кадр. */
export function createSharedUniforms() {
  return {
    uTime: { value: 0 },
    uNoise: { value: createNoise() },
    uProgress: { value: 0 }, // доля полёта от 0 до 1
    uFogLift: { value: 0 }, // насколько приподнят туман на первом экране
    uFlood: { value: 0 }, // сила снежного света в конце
    uOutside: { value: 14 }, // сколько камере осталось до плоскости знака
    uCamera: { value: new Vector3() },
    uFogColor: { value: new Color('#B490EA') },
    uFogDensity: { value: 0.043 },
    uPixel: { value: 1 }, // сколько пикселей в единице мира на расстоянии 1
    uDeep: { value: new Color(COLORS.deep) },
    uViolet: { value: new Color(COLORS.violet) },
    uLilac: { value: new Color(COLORS.lilac) },
    uSnow: { value: new Color(COLORS.snow) },
    uRim: { value: new Color(COLORS.rim) },
    uNight: { value: new Color(COLORS.night) },
    uPaper: { value: new Color(COLORS.paper) },
    uLight: { value: new Color(COLORS.light) },
  };
}

/** Объявления общих величин для шейдеров. */
export const UNIFORMS_GLSL = /* glsl */ `
  uniform float uTime, uProgress, uFlood, uOutside, uFogDensity, uPixel;
  uniform sampler2D uNoise;
  uniform vec3 uCamera, uFogColor, uDeep, uViolet, uLilac, uSnow, uRim, uNight, uPaper, uLight;
`;

/**
 * hazeAt — дымка внутри знака. Считается от плоскости знака, а не от камеры:
 * поэтому лес виден уже издалека, а не тонет в тумане, пока камера летит.
 * flooded — заливка снежным светом в конце: тёмное сначала становится
 * сиреневым и только потом белым, иначе лес выглядел бы серым.
 */
export const HAZE_GLSL = /* glsl */ `
  float hazeAt(float depth) {
    float inside = max(depth - uOutside, 0.0) * uFogDensity;
    return 1.0 - exp(-inside * inside);
  }
  vec3 flooded(vec3 color) {
    vec3 soft = mix(color, vec3(0.80, 0.68, 0.98), smoothstep(0.0, 0.55, uFlood));
    return mix(soft, uLight, smoothstep(0.2, 1.0, uFlood));
  }
`;
