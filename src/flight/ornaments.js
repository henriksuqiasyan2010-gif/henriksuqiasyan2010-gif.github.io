// То, что лежит и висит на знаке: снежные шапки сверху, сосульки снизу
// и большие снежинки вокруг.
import { DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { RADII, VERTICES, toWorld } from './glyph.js';
import { seeded } from './math.js';
import { UNIFORMS_GLSL, geometryFrom } from './shared.js';

const R = RADII.rim;
const trunkTop = toWorld(VERTICES.trunkTop);
const branchStart = toWorld(VERTICES.branchStart);
const elbowLow = toWorld(VERTICES.elbowLow);
const elbowHigh = toWorld(VERTICES.elbowHigh);
const armEnd = toWorld(VERTICES.armEnd);

// направление верхней перекладины и нормаль к ней (вверх)
const armLength = Math.hypot(armEnd[0] - elbowHigh[0], armEnd[1] - elbowHigh[1]);
const armDir = [(armEnd[0] - elbowHigh[0]) / armLength, (armEnd[1] - elbowHigh[1]) / armLength];
const armUp = [-armDir[1], armDir[0]];
const onArm = (t, side) => [
  elbowHigh[0] + armDir[0] * armLength * t + armUp[0] * R * side,
  elbowHigh[1] + armDir[1] * armLength * t + armUp[1] * R * side,
];

/**
 * Снежная шапка: «колбаска» снега вдоль кромки. path(t) даёт точку кромки и
 * направление вверх, up и down — толщину снега над кромкой и под ней,
 * taper — насколько быстро нижний край сходит на нет к концам.
 */
function snowCap(out, { path, up, down, depth, steps, seed, taper = 0.45 }) {
  const around = 14;
  const random = seeded(seed);
  const phases = [random() * 6, random() * 6, random() * 6];
  const base = out.position.length / 3;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { x, y, nx, ny } = path(t);
    // пухлость к краям сходит на нет, а волны делают край живым
    const body = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.45;
    const wave = Math.sin(t * steps * 0.55 + phases[0]) * 0.5 + Math.sin(t * steps * 0.23 + phases[1]) * 0.5;
    const above = Math.max(0.004, up * body * (1 + wave * 0.16));
    const hang = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** taper;
    const below = Math.max(0.004, down * hang * (1 + Math.sin(t * steps * 0.41 + phases[2]) * 0.16));
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2;
      const across = Math.cos(a) > 0 ? Math.cos(a) * above : Math.cos(a) * below;
      out.position.push(x + nx * across, y + ny * across, 0.05 + Math.sin(a) * depth * body);
      out.aUp.push(Math.cos(a), Math.sin(a));
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < around; k++) {
      const a = base + i * around + k;
      const b = base + i * around + ((k + 1) % around);
      out.index.push(a, b, a + around, b, b + around, a + around);
    }
  }
}

/** Сосулька: узкий гранёный конус, который висит строго вниз. */
function icicle(out, x, y, z, width, length) {
  const sides = 7;
  const base = out.position.length / 3;
  for (const [level, radius] of [
    [0, 1],
    [0.35, 0.6],
    [0.75, 0.24],
  ]) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      out.position.push(x + Math.cos(a) * width * radius, y - length * level, z + Math.sin(a) * width * radius * 0.8);
      out.aIce.push(level, Math.cos(a) * 0.45 + Math.sin(a) * 0.55);
    }
  }
  out.position.push(x, y - length, z);
  out.aIce.push(1, 0.6);
  for (let ring = 0; ring < 2; ring++) {
    for (let k = 0; k < sides; k++) {
      const a = base + ring * sides + k;
      const b = base + ring * sides + ((k + 1) % sides);
      out.index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const tip = base + sides * 3;
  for (let k = 0; k < sides; k++) out.index.push(base + sides * 2 + k, tip, base + sides * 2 + ((k + 1) % sides));
}

function createSnowCaps(shared) {
  const out = { position: [], aUp: [], index: [] };
  // на стволе снег лежит шапкой по дуге
  snowCap(out, {
    steps: 34,
    seed: 3,
    up: 0.05,
    down: 0.3,
    taper: 1.05,
    depth: 0.2,
    path: (t) => {
      const a = Math.PI * (1 - t) * 0.97 + Math.PI * 0.015;
      return { x: trunkTop[0] + Math.cos(a) * R, y: trunkTop[1] + Math.sin(a) * R, nx: Math.cos(a) * 0.35, ny: 1 };
    },
  });
  // на ветке — сугроб между стволом и наклонной частью
  const notchLeft = branchStart[0] + R;
  const notchRight = elbowLow[0] - 0.36;
  snowCap(out, {
    steps: 26,
    seed: 5,
    up: 0.13,
    down: 0.17,
    depth: 0.2,
    path: (t) => ({ x: notchLeft + (notchRight - notchLeft) * t, y: branchStart[1] + R - 0.01, nx: 0, ny: 1 }),
  });
  // на верхней перекладине — длинная полоса
  snowCap(out, {
    steps: 56,
    seed: 9,
    up: 0.055,
    down: 0.2,
    depth: 0.18,
    path: (t) => {
      const [x, y] = onArm(-0.05 + t * 1.07, 1);
      return { x, y, nx: armUp[0], ny: armUp[1] };
    },
  });

  return new Mesh(
    geometryFrom({ position: out.position, aUp: out.aUp }, out.index),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute vec2 aUp;
        varying vec2 vUp;
        varying vec2 vPoint;
        void main() {
          vUp = aUp;
          vPoint = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        varying vec2 vUp;
        varying vec2 vPoint;
        void main() {
          float bump = (texture2D(uNoise, vPoint * 0.7).r - 0.5) * 0.5;
          float light = smoothstep(-0.62, -0.5, vUp.x + bump);             // чёткая граница света и тени, как вырезано из бумаги
          vec3 shade = mix(uViolet, uLilac, smoothstep(-1.1, -0.45, vUp.x));
          vec3 top = mix(uSnow * 0.965, vec3(0.985, 0.97, 1.0), smoothstep(-0.2, 0.9, vUp.x + bump * 0.6));
          gl_FragColor = vec4(mix(shade, top, light), 1.0);
        }`,
    }),
  );
}

function createIcicles(shared) {
  const out = { position: [], aIce: [], index: [] };
  const random = seeded(21);
  const row = (count, place) => {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5 + (random() - 0.5) * 0.45) / count;
      const [x, y] = place(t);
      const long = random() ** 1.6;
      // висят чуть впереди рамки, иначе её чёрный лист их закроет
      icicle(out, x, y + 0.02, 0.07 + random() * 0.07, 0.036 + long * 0.022, 0.11 + long * 0.27);
    }
  };
  row(13, (t) => [branchStart[0] + R + 0.06 + t * 1.56, branchStart[1] - R]);
  row(19, (t) => onArm(0.17 + t * 0.81, -1));

  return new Mesh(
    geometryFrom({ position: out.position, aIce: out.aIce }, out.index),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute vec2 aIce;
        varying vec2 vIce;
        void main() {
          vIce = aIce;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        varying vec2 vIce;
        void main() {
          vec3 ice = mix(uLilac, uRim, smoothstep(0.0, 0.5, vIce.x));
          ice = mix(ice, uSnow, smoothstep(0.1, 0.75, vIce.y) * 0.55 + vIce.x * 0.25);
          gl_FragColor = vec4(ice, 1.0);
        }`,
    }),
  );
}

/** Одна снежинка: шесть лучей с веточками, нарисованными толстой линией. */
function snowflakeGeometry() {
  const position = [];
  const index = [];
  const stroke = ([ax, ay], [bx, by], half) => {
    const a0 = Math.atan2(by - ay, bx - ax);
    const base = position.length / 3;
    const steps = 5;
    // линия с круглыми концами: полукруг у начала и полукруг у конца
    for (const [cx, cy, from] of [
      [bx, by, a0 - Math.PI / 2],
      [ax, ay, a0 + Math.PI / 2],
    ]) {
      for (let k = 0; k <= steps; k++) {
        const a = from + (Math.PI * k) / steps;
        position.push(cx + Math.cos(a) * half, cy + Math.sin(a) * half, 0);
      }
    }
    const total = (steps + 1) * 2;
    for (let k = 1; k < total - 1; k++) index.push(base, base + k, base + k + 1);
  };
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm * Math.PI) / 3 + Math.PI / 6;
    const at = (r, turn = 0, length = 0) => [
      Math.cos(a) * r + Math.cos(a + turn) * length,
      Math.sin(a) * r + Math.sin(a + turn) * length,
    ];
    stroke([0, 0], at(0.94), 0.055);
    for (const side of [-1, 1]) {
      stroke(at(0.42), at(0.42, (side * Math.PI) / 3.4, 0.27), 0.048);
      stroke(at(0.66), at(0.66, (side * Math.PI) / 3.6, 0.27), 0.044);
    }
  }
  return geometryFrom({ position }, index);
}

// Где снежинки стоят на картинке: x, y, радиус в пикселях и глубина,
// на которую мы их вынесли к зрителю.
const FLAKES = [
  [665, 537, 41, 5.4],
  [384, 166, 35, 6.6],
  [755, 780, 33, 4.6],
  [538, 716, 29, 3.6],
  [844, 447, 25, 7.4],
  [115, 243, 23, 7.9],
  [410, 883, 23, 6.2],
  [883, 153, 21, 5.0],
  [614, 115, 20, 3.9],
  [345, 385, 20, 2.6],
  [89, 614, 20, 5.9],
  [716, 652, 16, 2.9],
];

function createSnowflakes(shared, cameraStart) {
  const random = seeded(33);
  const base = snowflakeGeometry();
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setIndex(base.getIndex());
  const place = [];
  const spin = [];
  for (const [px, py, radius, z] of FLAKES) {
    // сдвигаем ближе к камере и уменьшаем так, чтобы на старте снежинка
    // оказалась ровно там же, где на картинке
    const k = (cameraStart - z) / cameraStart;
    const [x, y] = toWorld([px, py]);
    place.push(x * k, y * k, z, (radius / 100) * k);
    spin.push(random() * Math.PI, (random() < 0.5 ? -1 : 1) * (0.05 + random() * 0.1), random() * 6.28);
  }
  geometry.setAttribute('iPlace', new InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.setAttribute('iSpin', new InstancedBufferAttribute(new Float32Array(spin), 3));
  geometry.instanceCount = FLAKES.length;

  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      uniforms: shared,
      vertexShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        attribute vec4 iPlace;
        attribute vec3 iSpin;
        varying float vNear;
        varying float vShine;
        void main() {
          float a = iSpin.x + uTime * iSpin.y;
          float tilt = sin(uTime * 0.5 + iSpin.z) * 0.45;                   // снежинка чуть покачивается
          vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
          vec3 local = vec3(p.x * cos(tilt), p.y, p.x * sin(tilt)) * iPlace.w;
          vec3 center = iPlace.xyz + vec3(sin(uTime * 0.31 + iSpin.z), cos(uTime * 0.27 + iSpin.z * 2.0), 0.0) * 0.05;
          vec4 view = modelViewMatrix * vec4(center + local, 1.0);
          vNear = smoothstep(0.25, 1.1, -view.z);                           // у самой камеры растворяется
          vShine = 0.5 + 0.5 * sin(tilt * 3.0 + position.x * 2.0);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        varying float vNear;
        varying float vShine;
        void main() {
          vec3 color = mix(vec3(0.60, 0.42, 0.90), vec3(0.74, 0.57, 0.98), vShine);
          gl_FragColor = vec4(color, vNear);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

export function createOrnaments(shared, cameraStart) {
  const group = new Group();
  const flakes = createSnowflakes(shared, cameraStart);
  group.add(createSnowCaps(shared), createIcicles(shared), flakes);
  return {
    group,
    setQuality: ({ flakes: count }) => {
      flakes.geometry.instanceCount = Math.min(count, FLAKES.length);
    },
  };
}
