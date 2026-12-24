// Мир внутри знака: небо, Арарат, снежное поле, лес и птицы.
import {
  BackSide,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import { ARARAT_PARTS } from './ararat-shape.js';
import { toWorld } from './glyph.js';
import { fillBetween } from './layers.js';
import { lerp, seeded, smoothstep } from './math.js';
import { CAMERA_START, MAN, groundAt, laneX, poseAt } from './path.js';
import { HAZE_GLSL, UNIFORMS_GLSL, geometryFrom } from './shared.js';

/** Направление на свет: он встаёт за седловиной Арарата. */
const SUN = [-0.1, 0.075, -1];

/* ---------- небо ---------- */

function createSky(shared) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: shared,
    vertexShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 clip = projectionMatrix * viewMatrix * vec4(position * 60.0 + uCamera, 1.0);
        gl_Position = clip.xyww;                                             // всегда на самом дальнем плане
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      ${HAZE_GLSL}
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float up = dir.y;
        vec3 color = mix(vec3(0.70, 0.535, 0.925), vec3(0.585, 0.35, 0.86), smoothstep(-0.03, 0.12, up));
        color = mix(color, vec3(0.40, 0.205, 0.70), smoothstep(0.12, 0.6, up));

        // облака вытянуты вдоль горизонта и медленно плывут
        vec2 q = vec2(atan(dir.x, -dir.z) * 0.75, up * 2.6);
        float soft = texture2D(uNoise, q + vec2(uTime * 0.0018, 0.0)).r;
        float thin = texture2D(uNoise, q * vec2(1.7, 3.6) + vec2(uTime * 0.0032, 0.4)).r;
        float cloud = smoothstep(0.45, 0.82, soft * 0.62 + thin * 0.42);
        color = mix(color, vec3(0.74, 0.595, 0.95), cloud * 0.5);

        vec3 away = (dir - normalize(vec3(${SUN.join(', ')}))) * vec3(1.0, 1.5, 1.0);
        float halo = exp(-dot(away, away) * 9.0);
        color = mix(color, uSnow, halo * (0.2 + 0.6 * smoothstep(0.42, 0.8, uProgress)));
        gl_FragColor = vec4(flooded(color), 1.0);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(1, 24, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // после всего непрозрачного: рисуем только там, где небо видно
  return mesh;
}

/* ---------- Арарат ---------- */

const MOUNTAIN_Z = -62;

function createArarat(shared) {
  const position = [];
  const aColor = [];
  const index = [];
  const add = (points, hex, z) => {
    const color = new Color(hex);
    const base = position.length / 3;
    for (const [x, y] of points) {
      position.push(x, y, z);
      aColor.push(color.r, color.g, color.b);
    }
    for (const [a, b, c] of fillBetween(points)) index.push(base + a, base + b, base + c);
  };

  for (const part of ARARAT_PARTS) add(part.points, part.color, part.z);

  const mesh = new Mesh(
    geometryFrom({ position, aColor }, index),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vHeight;
        void main() {
          vColor = aColor;
          vHeight = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        ${HAZE_GLSL}
        varying vec3 vColor;
        varying float vHeight;
        void main() {
          vec3 haze = vec3(0.725, 0.57, 0.94);
          vec3 color = mix(vColor, haze, 0.12 + 0.8 * smoothstep(0.5, 0.06, vHeight));
          gl_FragColor = vec4(flooded(color), 1.0);
        }`,
    }),
  );
  mesh.frustumCulled = false;

  // Вершины попадают туда же, где горы стоят на картинке: Сис виден
  // в стволе, Масис — в наклонной части знака.
  const k = (CAMERA_START - MOUNTAIN_Z) / CAMERA_START;
  const masis = toWorld([489, 409]);
  const sis = toWorld([211, 470]);
  const width = ((masis[0] - sis[0]) / 2.35) * k;
  const height = ((masis[1] - sis[1]) / 0.3) * k;
  mesh.position.set(masis[0] * k, masis[1] * k - height, MOUNTAIN_Z);
  mesh.scale.set(width, height, 1);

  return {
    mesh,
    // внутри знака горы «подрастают»: так они остаются главными над лесом
    grow: (amount) => mesh.scale.set(width * lerp(1, 1.16, amount), height * lerp(1, 1.42, amount), 1),
  };
}

/* ---------- снежное поле ---------- */

function createGround(shared) {
  const nx = 90;
  const nz = 70;
  const position = [];
  const aSlope = [];
  const index = [];
  for (let j = 0; j <= nz; j++) {
    // ближе к камере сетка гуще
    const z = -0.32 - 60 * (j / nz) ** 1.7;
    for (let i = 0; i <= nx; i++) {
      const s = (i / nx) * 2 - 1;
      const x = laneX(z) + Math.sign(s) * Math.abs(s) ** 1.6 * (16 - z * 0.75);
      const y = groundAt(x, z);
      position.push(x, y, z);
      const e = 0.05;
      aSlope.push((groundAt(x - e, z) - groundAt(x + e, z)) / (2 * e), (groundAt(x, z - e) - groundAt(x, z + e)) / (2 * e));
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  }
  const mesh = new Mesh(
    geometryFrom({ position, aSlope }, index),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute vec2 aSlope;
        varying vec2 vSlope;
        varying vec3 vPoint;
        varying float vDepth;
        void main() {
          vSlope = aSlope;
          vPoint = position;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vDepth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        ${HAZE_GLSL}
        varying vec2 vSlope;
        varying vec3 vPoint;
        varying float vDepth;
        void main() {
          float drift = texture2D(uNoise, vPoint.xz * vec2(0.052, 0.021)).r;
          float fine = texture2D(uNoise, vPoint.xz * vec2(0.16, 0.06) + 0.37).r;
          float light = 0.68 - vSlope.y * 1.3 - abs(vSlope.x) * 0.45 + (drift - 0.5) * 1.15 + (fine - 0.5) * 0.3;

          // сугробы сложены из листов: тон меняется ступенями с чётким краем
          float steps = clamp(light, 0.0, 0.999) * 5.0;
          float edge = clamp(fwidth(steps) * 1.2, 0.0, 0.5);
          float level = floor(steps) + smoothstep(1.0 - edge, 1.0, fract(steps));
          float under = smoothstep(0.62, 1.0, fract(steps)) * (1.0 - smoothstep(1.0 - edge, 1.0, fract(steps)));
          vec3 color = mix(vec3(0.63, 0.465, 0.885), vec3(0.955, 0.925, 1.0), level / 5.0);
          color *= 1.0 - under * 0.07 * step(level, 3.9);                                       // тень под краем верхнего листа

          // длинная тень человека тянется к зрителю
          vec2 s = vPoint.xz - vec2(${MAN.x.toFixed(2)}, ${MAN.z.toFixed(2)});
          s.x -= s.y * 0.07;
          float shadow = smoothstep(0.17, 0.05, abs(s.x) - s.y * 0.035) * smoothstep(-0.04, 0.05, s.y) * smoothstep(2.9, 0.0, s.y);
          color = mix(color, uDeep, shadow * 0.55);

          float spark = step(0.985, texture2D(uNoise, vPoint.xz * 3.7).r) * smoothstep(7.0, 1.0, vDepth);
          color += spark * 0.12;
          color = mix(color, uFogColor * 1.08, hazeAt(vDepth) * 0.9);
          gl_FragColor = vec4(flooded(color), 1.0);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- лес ---------- */

/**
 * Ёлка из нескольких бумажных ярусов: верхний лежит поверх нижнего и бросает
 * на него тень. Высота ёлки — 1, основание — в нуле.
 */
function firGeometry(tiers, seed) {
  const random = seeded(seed);
  const position = [];
  const aShade = [];
  const index = [];
  const add = (points, z, shadeOf) => {
    const base = position.length / 3;
    for (const [x, y] of points) {
      position.push(x, y, z);
      aShade.push(shadeOf(x, y));
    }
    for (const [a, b, c] of fillBetween(points)) index.push(base + a, base + b, base + c);
  };
  add([[-0.02, -0.02], [0.02, -0.02], [0.016, 0.16], [-0.016, 0.16]], -0.02, () => 0);
  for (let k = 0; k < tiers; k++) {
    const t = (k + 1) / tiers;
    const top = k === 0 ? 1 : 1 - (k / tiers) * 0.95 + 0.14;
    const bottom = 1 - t * 0.965;
    const half = 0.05 + 0.2 * t ** 1.1;
    const tall = top - bottom;
    const jag = () => (random() - 0.5) * 0.014;
    // правая и левая стороны чуть разные: лапа, изгиб, острый кончик вниз
    const side = (s) => {
      const w = half * (0.94 + random() * 0.12);
      return [
        [s * w * 0.3, bottom + tall * 0.63],
        [s * w * 0.66, bottom + tall * 0.27],
        [s * w, bottom - 0.006 + jag()],
      ];
    };
    // нижний край между кончиками: зубцы веток
    const teeth = [0.82, 0.68, 0.52, 0.35, 0.18, 0.05].map((x, i) => [x, i % 2 === 0 ? 0.016 + 0.022 * t : -0.012]);
    const right = side(1);
    const left = side(-1);
    const under = [
      ...teeth.map(([x, y]) => [x * half, bottom + y + jag()]),
      ...teeth.reverse().map(([x, y]) => [-x * half, bottom + y + jag()]),
    ];
    const points = [[0.004, top], ...right, ...under, ...left.reverse()];
    const z = (tiers - k) * 0.022;
    add(points, z, (x, y) => smoothstep(top, bottom, y) * 0.8 + Math.abs(x / half) * 0.2);
  }
  return geometryFrom({ position, aShade }, index);
}

/**
 * Арарат должен быть виден с просеки целиком. Функция говорит, какой высоты
 * может быть ёлка в точке (x, z), чтобы не закрыть обе вершины.
 */
function heightLimit(x, z) {
  const scale = (CAMERA_START - MOUNTAIN_Z) / CAMERA_START;
  const [sis, masis] = [toWorld([211, 470])[0] * scale, toWorld([489, 409])[0] * scale];
  let limit = Infinity;
  for (const p of [0.46, 0.55, 0.64, 0.72, 0.78]) {
    const [ex, ey, ez] = poseAt(p).position;
    const away = ez - z;
    if (away < 1.5) continue;
    const angle = (x - ex) / away;
    const from = (sis - ex) / (ez - MOUNTAIN_Z) - 0.09;
    const to = (masis - ex) / (ez - MOUNTAIN_Z) + 0.15;
    if (angle > from && angle < to) limit = Math.min(limit, ey + away * 0.085 - groundAt(x, z));
  }
  return limit;
}

/** Раскладываем ёлки: вокруг просеки, со свободным местом для камеры. */
function plantTrees() {
  const random = seeded(77);
  const trees = [];
  const add = (x, z, height, options = {}) => trees.push({ x, z, height, part: 0, early: 0, order: 0, ...options });

  // две большие ёлки обрамляют человека, как на картинке. Они отходят раньше
  // остальных, чтобы открыть вид на горы
  add(-5.66, -9.3, 4.0, { part: 1.5, early: 3.6 });
  add(-3.4, -9.15, 4.2, { part: 2.3, early: 4.4 });

  // «занавес» за человеком: эти ёлки стоят поперёк пути и расступаются
  const curtain = (z, offsets) => {
    for (const [off, height] of offsets) {
      add(laneX(z) + off, z - Math.abs(off) * 0.35, height, { side: Math.sign(off), part: 2.35 - Math.abs(off) * 0.45 });
    }
  };
  curtain(-12.9, [[-0.34, 1.35], [0.42, 1.5], [-1.12, 1.75], [1.2, 1.8], [-1.95, 2.3], [2.05, 2.35]]);
  curtain(-16.6, [[0.12, 1.7], [-0.74, 1.85], [0.95, 1.95], [-1.62, 2.2], [1.85, 2.3]]);

  const free = (x, z, gap) => trees.every((t) => Math.hypot(t.x - x, (t.z - z) * 0.8) > gap);
  const scatter = (count, zFrom, zTo, inner, spread, low, high, order) => {
    for (let placed = 0, tries = 0; placed < count && tries < count * 40; tries++) {
      const z = lerp(zFrom, zTo, random());
      const side = random() < 0.5 ? -1 : 1;
      const off = inner + random() ** 1.25 * spread;
      const x = laneX(z) + side * off;
      if (!free(x, z, order < 2 ? 1.05 : 1.15)) continue;
      const tall = Math.min(lerp(low, high, random()), heightLimit(x, z));
      if (tall < 1) continue;
      add(x, z, tall, { part: 0.9 * smoothstep(inner + 3, inner, off), order });
      placed++;
    }
  };
  scatter(16, -2.6, -7.2, 2.7, 6, 3.2, 4.6, 1);
  scatter(38, -9.6, -18, 2.4, 10, 3.0, 4.7, 1);
  scatter(50, -18, -30, 0.6, 18, 2.9, 4.5, 2);
  scatter(64, -30, -52, 0.4, 30, 2.8, 4.8, 3);
  return trees;
}

function createForest(shared) {
  const group = new Group();
  const variants = [firGeometry(4, 1), firGeometry(5, 2), firGeometry(4, 5)];
  const buckets = variants.map(() => []);
  const random = seeded(5);
  plantTrees().forEach((tree, i) => buckets[i % variants.length].push(tree));

  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: shared,
    vertexShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      attribute float aShade;
      attribute vec4 iPlace;   // x, y, z основания и высота
      attribute vec4 iMood;    // сторона просеки и сдвиг, ширина, фаза ветра, насколько раньше отходит
      varying float vShade;
      varying float vHeight;
      varying float vDepth;
      varying float vLift;
      void main() {
        vec3 p = position;
        float close = smoothstep(7.4, 2.8, uCamera.z - iPlace.z - iMood.w);  // камера подлетает — ёлка отходит
        float part = close * iMood.x;
        float sway = sin(uTime * 0.9 + iMood.z) * 0.012 + sin(uTime * 2.1 + iMood.z * 3.0) * 0.004;
        p.x = p.x * iMood.y + (sway + part * 0.07) * p.y * p.y;              // верхушка качается сильнее
        vec3 world = vec3(iPlace.x + part + p.x * iPlace.w, iPlace.y + p.y * iPlace.w, iPlace.z + p.z * iPlace.w);
        vec4 view = viewMatrix * vec4(world, 1.0);
        vShade = aShade;
        vHeight = position.y;
        vLift = world.y;
        vDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      ${HAZE_GLSL}
      varying float vShade;
      varying float vHeight;
      varying float vDepth;
      varying float vLift;
      void main() {
        vec3 color = mix(vec3(0.098, 0.043, 0.215), vec3(0.245, 0.112, 0.475), vShade);
        float far = hazeAt(vDepth);
        color = mix(color, uFogColor * 0.96, far * 0.96);
        color = mix(color, uFogColor * 1.06, smoothstep(0.34, 0.0, vHeight) * (0.12 + 0.6 * far)); // у земли туман гуще
        gl_FragColor = vec4(flooded(color), 1.0);
      }`,
  });

  const meshes = buckets.map((trees, v) => {
    // сначала самые важные: при низком качестве хвост списка просто не рисуется
    trees.sort((a, b) => a.order - b.order);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', variants[v].getAttribute('position'));
    geometry.setAttribute('aShade', variants[v].getAttribute('aShade'));
    geometry.setIndex(variants[v].getIndex());
    const place = [];
    const mood = [];
    for (const t of trees) {
      const side = t.side ?? Math.sign(t.x - laneX(t.z));
      place.push(t.x, groundAt(t.x, t.z) - 0.03 * t.height, t.z, t.height);
      mood.push(side * t.part, lerp(0.88, 1.12, random()), random() * 6.28, t.early);
    }
    geometry.setAttribute('iPlace', new InstancedBufferAttribute(new Float32Array(place), 4));
    geometry.setAttribute('iMood', new InstancedBufferAttribute(new Float32Array(mood), 4));
    geometry.instanceCount = trees.length;
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, total: trees.length };
  });
  return {
    group,
    thin: (share) => {
      for (const { mesh, total } of meshes) mesh.geometry.instanceCount = Math.max(4, Math.round(total * share));
    },
  };
}

/* ---------- птицы ---------- */

function createBirds(shared) {
  // крылья — дуга, которая сужается к концам
  const position = [];
  const index = [];
  const steps = 8;
  for (const side of [-1, 1]) {
    const base = position.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = side * t;
      const y = 0.34 * Math.sin(t * Math.PI * 0.78);
      const half = lerp(0.085, 0.018, t ** 1.4);
      position.push(x, y + half, 0, x, y - half, 0);
    }
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const base = geometryFrom({ position }, index);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setIndex(base.getIndex());

  const k = (CAMERA_START + 24) / CAMERA_START;
  const start = [
    [578, 293, 15],
    [665, 267, 14],
    [622, 311, 12],
    [716, 299, 10],
    [511, 408, 12],
    [700, 240, 8],
    [745, 262, 8],
  ];
  // куда стая перелетает, когда камера внутри: над просекой, перед Араратом
  const inside = [
    [-7.6, 1.55],
    [-6.2, 2.25],
    [-5.0, 1.35],
    [-9.4, 2.5],
    [-3.6, 2.6],
    [-8.4, 3.1],
    [-4.4, 3.4],
  ];
  const from = [];
  const to = [];
  start.forEach(([px, py, size], i) => {
    const [x, y] = toWorld([px, py]);
    from.push(x * k, y * k, (size / 100) * k);
    to.push(inside[i][0], inside[i][1], i * 1.7);
  });
  geometry.setAttribute('iFrom', new InstancedBufferAttribute(new Float32Array(from), 3));
  geometry.setAttribute('iTo', new InstancedBufferAttribute(new Float32Array(to), 3));
  geometry.instanceCount = start.length;

  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: shared,
      vertexShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        attribute vec3 iFrom;
        attribute vec3 iTo;
        void main() {
          float move = smoothstep(0.26, 0.6, uProgress);
          vec2 at = mix(iFrom.xy, iTo.xy, move);
          at += vec2(sin(uTime * 0.21 + iTo.z), cos(uTime * 0.33 + iTo.z * 1.7) * 0.4) * 0.32;
          float glide = smoothstep(-0.2, 0.6, sin(uTime * 0.5 + iTo.z * 2.0));  // то машут, то планируют
          float flap = sin(uTime * 7.0 + iTo.z * 4.0) * 0.55 * glide;
          vec3 p = position;
          p.y += flap * abs(p.x) * abs(p.x);
          p.x *= 1.0 - abs(flap) * 0.18;
          gl_Position = projectionMatrix * viewMatrix * vec4(vec3(at, -24.0) + p * iFrom.z, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        void main() { gl_FragColor = vec4(vec3(0.24, 0.12, 0.44), 0.86 * (1.0 - uFlood)); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

export function createWorld(shared) {
  const group = new Group();
  const ararat = createArarat(shared);
  const forest = createForest(shared);
  group.add(createSky(shared), ararat.mesh, createGround(shared), forest.group, createBirds(shared));
  return {
    group,
    update: (p) => ararat.grow(smoothstep(0.2, 0.58, p)),
    setQuality: ({ trees }) => forest.thin(trees),
  };
}
