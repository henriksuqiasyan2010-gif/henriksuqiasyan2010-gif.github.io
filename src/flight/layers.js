// Коробка из листов бумаги. Каждый лист — настоящая 3D-пластина с отверстием
// в форме знака. Чем ближе лист к зрителю, тем больше отверстие, поэтому
// вместе они складываются в туннель, через который пролетает камера.
import { DoubleSide, Group, Mesh, ShaderMaterial, ShapeUtils, Vector2 } from 'three';
import { RADII, SEGMENTS, marksAlong, outline, sheetRadii } from './glyph.js';
import { SHEETS, sheetZ } from './layers-config.js';
import { UNIFORMS_GLSL, geometryFrom } from './shared.js';

const isGrey = (i) => i % 2 === 1;

/** Расстояние до оси знака прямо в шейдере: по нему считаются свет и тени. */
const GLYPH_GLSL = /* glsl */ `
  float toSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }
  float glyphDistance(vec2 p) {
    float d = 1e6;
    ${SEGMENTS.map(
      ([a, b]) =>
        `d = min(d, toSegment(p, vec2(${a.map((v) => v.toFixed(4)).join(', ')}), vec2(${b
          .map((v) => v.toFixed(4))
          .join(', ')})));`,
    ).join('\n    ')}
    return d;
  }
`;

/** Треугольники между внешней границей и отверстием. */
export function fillBetween(outer, hole) {
  const toVectors = (points) => points.map(([x, y]) => new Vector2(x, y));
  return ShapeUtils.triangulateShape(toVectors(outer), hole ? [toVectors(hole)] : []);
}

function createSheets(shared) {
  const { count, thickness, reach } = SHEETS;
  const radii = sheetRadii(count + 1);
  const position = [];
  const aSheet = []; // радиус отверстия, радиус следующего листа, тон, номер
  const aWall = []; // 0 — лицо листа, 1 — торец
  const index = [];
  const frame = [
    [-reach, -reach],
    [reach, -reach],
    [reach, reach],
    [-reach, reach],
  ];

  // Сначала ближние листы, потом дальние: закрытые пиксели видеокарта
  // отбросит ещё до раскраски, и туннель рисуется почти бесплатно.
  for (let i = count - 1; i >= 0; i--) {
    const hole = outline(radii[i]);
    const front = sheetZ(i);
    const data = [radii[i], radii[i + 1], isGrey(i) ? 0 : 1, i / count];
    let base = position.length / 3;
    for (const [x, y] of [...frame, ...hole]) {
      position.push(x, y, front);
      aSheet.push(...data);
      aWall.push(0);
    }
    for (const [a, b, c] of fillBetween(frame, hole)) index.push(base + a, base + b, base + c);

    base = position.length / 3;
    hole.forEach(([x, y]) => {
      position.push(x, y, front, x, y, front - thickness);
      aSheet.push(...data, ...data);
      aWall.push(1, 1);
    });
    hole.forEach((_, k) => {
      const a = base + k * 2;
      const b = base + ((k + 1) % hole.length) * 2;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    });
  }

  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 aSheet;
      attribute float aWall;
      varying vec2 vPoint;
      varying vec4 vSheet;
      varying float vWall;
      void main() {
        vPoint = position.xy;
        vSheet = aSheet;
        vWall = aWall;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      ${GLYPH_GLSL}
      varying vec2 vPoint;
      varying vec4 vSheet;
      varying float vWall;
      void main() {
        float d = glyphDistance(vPoint);
        float lamp = exp(-(d - ${RADII.rim.toFixed(3)}) * 1.35);          // свет из окна слабеет с расстоянием
        float grain = texture2D(uNoise, vPoint * 1.9).r - 0.5;
        float fibre = texture2D(uNoise, vPoint * 0.23).r - 0.5;

        vec3 face = mix(uPaper, uNight * 1.05, vSheet.z);
        face *= 1.0 + grain * 0.22 + fibre * 0.5;
        float edge = d - vSheet.x;                                          // сколько до края этого листа
        face += uViolet * lamp * (0.085 + 0.34 * exp(-edge * 11.0));
        face += uDeep * 0.16 * smoothstep(3.0, -4.5, vPoint.y);             // внизу бумага лиловее, как на картинке
        face *= 1.0 - 0.7 * smoothstep(vSheet.y - 0.15, vSheet.y + 0.015, d); // тень от листа, который лежит выше

        vec3 wall = mix(uPaper * 1.9, uRim, clamp(lamp * 1.15, 0.0, 1.0));   // торец бумаги ловит свет
        gl_FragColor = vec4(mix(face, wall, vWall), 1.0);
      }`,
  });
  const mesh = new Mesh(geometryFrom({ position, aSheet, aWall }, index), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Рисунок на бумаге: чёрточки, ромбы и тонкие линии, как на картинке. */
function createInk(shared) {
  const position = [];
  const aInk = []; // яркость линии
  const index = [];
  const radii = sheetRadii(SHEETS.count + 1);

  const quad = (points, z, ink) => {
    const base = position.length / 3;
    for (const [x, y] of points) {
      position.push(x, y, z);
      aInk.push(ink);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  // прямоугольник в осях «вдоль контура — поперёк контура»
  const bar = (m, along, across, z, ink) => {
    const [nx, ny] = [m.ty, -m.tx];
    const corner = (a, n) => [m.x + m.tx * a + nx * n, m.y + m.ty * a + ny * n];
    quad([corner(-along, -across), corner(along, -across), corner(along, across), corner(-along, across)], z, ink);
  };
  const diamond = (m, size, line, z, ink) => {
    const [nx, ny] = [m.ty, -m.tx];
    const ring = (k) =>
      [
        [k, 0],
        [0, k],
        [-k, 0],
        [0, -k],
      ].map(([a, n]) => [m.x + m.tx * a + nx * n, m.y + m.ty * a + ny * n]);
    const outer = ring(size);
    const inner = ring(size - line);
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      quad([outer[k], outer[next], inner[next], inner[k]], z, ink);
    }
  };
  const ringLine = (r, width, z, ink) => {
    const outer = outline(r + width / 2);
    const inner = outline(r - width / 2);
    const base = position.length / 3;
    for (const [x, y] of [...outer, ...inner]) {
      position.push(x, y, z);
      aInk.push(ink);
    }
    for (const [a, b, c] of fillBetween(outer, inner)) index.push(base + a, base + b, base + c);
  };

  for (let i = 1; i < SHEETS.count; i++) {
    const z = sheetZ(i) + 0.006;
    if (!isGrey(i)) {
      ringLine(radii[i] + RADII.inkLine, 0.017, z, 0.62);
      continue;
    }
    const middle = outline(radii[i] + RADII.step / 2, 0.05);
    const withTicks = ((i - 1) / 2) % 2 === 0;
    if (withTicks) {
      // каждая шестая чёрточка длинная — как на линейке
      const marks = marksAlong(middle, 0.116);
      marks.forEach((m, k) => bar(m, 0.0085, k % 6 === 0 ? 0.09 : 0.04, z, k % 6 === 0 ? 0.95 : 0.72));
    } else {
      marksAlong(middle, 0.337).forEach((m) => diamond(m, 0.074, 0.025, z, 0.6));
    }
  }

  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute float aInk;
      varying float vInk;
      varying vec2 vPoint;
      void main() {
        vInk = aInk;
        vPoint = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS_GLSL}
      ${GLYPH_GLSL}
      varying float vInk;
      varying vec2 vPoint;
      void main() {
        float lamp = exp(-(glyphDistance(vPoint) - 0.56) * 0.8);
        vec3 ink = mix(vec3(0.30, 0.285, 0.33), uLilac, 0.10 + lamp * 0.5);
        gl_FragColor = vec4(ink * vInk, 1.0);
      }`,
  });
  const mesh = new Mesh(geometryFrom({ position, aInk }, index), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Светлая кромка окна: лицо, толстая внутренняя стенка и тень внутри. */
function createWindowFrame(shared) {
  const group = new Group();
  const outer = outline(RADII.rim + 0.004);
  const inner = outline(RADII.window);
  const front = 0.016;
  const back = -0.34;

  const position = [];
  const aLit = []; // 1 — светлая кромка, 0 — тёмная глубина стенки
  const index = [];
  for (const [x, y] of [...outer, ...inner]) {
    position.push(x, y, front);
    aLit.push(1);
  }
  for (const triangle of fillBetween(outer, inner)) index.push(...triangle);
  const base = position.length / 3;
  inner.forEach(([x, y]) => {
    position.push(x, y, front, x, y, back);
    aLit.push(0.62, 0);
  });
  inner.forEach((_, k) => {
    const a = base + k * 2;
    const b = base + ((k + 1) % inner.length) * 2;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  });
  const rim = new Mesh(
    geometryFrom({ position, aLit }, index),
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute float aLit;
        varying float vLit;
        void main() {
          vLit = aLit;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        varying float vLit;
        void main() {
          vec3 color = mix(uDeep * 0.9, uViolet, smoothstep(0.0, 0.62, vLit));
          color = mix(color, uRim, smoothstep(0.62, 0.9, vLit));
          gl_FragColor = vec4(color, 1.0);
        }`,
    }),
  );
  group.add(rim);

  // полупрозрачная тёмная полоска внутри окна, как тонкий лёд у края
  const edge = outline(RADII.window + 0.004);
  const ice = outline(RADII.window - 0.075);
  const icePosition = [...edge, ...ice].flatMap(([x, y]) => [x, y, -0.06]);
  const iceMesh = new Mesh(
    geometryFrom({ position: icePosition }, fillBetween(edge, ice).flat()),
    new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: shared,
      vertexShader: /* glsl */ `
        void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        void main() { gl_FragColor = vec4(uDeep * 0.62, 0.52); }`,
    }),
  );
  iceMesh.renderOrder = 5;
  group.add(iceMesh);
  return group;
}

/** pause — передышка для страницы между тяжёлыми частями. */
export async function createLayers(shared, pause) {
  const group = new Group();
  for (const create of [createSheets, createInk, createWindowFrame]) {
    group.add(create(shared));
    await pause();
  }
  return group;
}
