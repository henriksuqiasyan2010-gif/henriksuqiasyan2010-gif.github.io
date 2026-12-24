// Чёрный силуэт человека со сложенными руками. Он вырезан из нескольких
// листов чёрной бумаги: тело сзади, руки спереди. У каждого листа тонкий
// светлый край, как у контуров знака: вблизи по нему видно, что руки сложены,
// а издалека это читается по локтям.
import { DoubleSide, Group, Mesh, Path, Shape, ShapeGeometry, ShaderMaterial } from 'three';
import { MAN_LAYERS } from './man-shape.js';
import { MAN, MAN_FEET } from './path.js';
import { UNIFORMS_GLSL } from './shared.js';

const UNIT = 1000; // высота фигуры в файле man-shape.js

/** Превращает строку SVG (только команды M, L, C, Z) в контуры Three.js. */
export function parsePath(d) {
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const contours = [];
  let current = null;
  let i = 0;
  let command = '';
  const point = () => [Number(tokens[i++]) / UNIT, -Number(tokens[i++]) / UNIT];
  while (i < tokens.length) {
    if (/[MLCZ]/i.test(tokens[i])) command = tokens[i++].toUpperCase();
    if (command === 'M') {
      current = new Path();
      contours.push(current);
      current.moveTo(...point());
      command = 'L';
    } else if (command === 'L') {
      current.lineTo(...point());
    } else if (command === 'C') {
      current.bezierCurveTo(...point(), ...point(), ...point());
    } else if (command === 'Z') {
      current.closePath();
      command = '';
    } else {
      throw new Error(`Неизвестная команда в контуре фигуры: ${tokens[i]}`);
    }
  }
  return contours;
}

const toShape = (contours) => {
  const [outer, ...holes] = contours;
  const shape = new Shape();
  shape.curves = outer.curves;
  shape.holes = holes;
  return shape;
};

/** Чуть раздутый контур: из-под чёрного листа выглядывает светлый край. */
function grown(contours, by) {
  const points = contours[0].getPoints(14);
  if (points[0].distanceTo(points.at(-1)) < 1e-6) points.pop();
  const n = points.length;
  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % n];
    area += p.x * q.y - q.x * p.y;
  });
  const sign = area > 0 ? 1 : -1;
  return new Shape(
    points.map((p, i) => {
      const a = points[(i + n - 1) % n];
      const b = points[(i + 1) % n];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return p.clone().set(p.x + (sign * (b.y - a.y) * by) / length, p.y - (sign * (b.x - a.x) * by) / length);
    }),
  );
}

export function createMan(shared) {
  const group = new Group();
  const paint = (color) =>
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: shared,
      vertexShader: /* glsl */ `
        void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS_GLSL}
        void main() { gl_FragColor = vec4(${color}, 1.0); }`,
    });
  const black = paint('vec3(0.027, 0.016, 0.047)');
  const lit = paint('mix(uLilac, uSnow, 0.25)');

  MAN_LAYERS.forEach(({ d }, i) => {
    const contours = parsePath(d);
    const sheet = new Mesh(new ShapeGeometry(toShape(contours), 14), black);
    sheet.position.z = i * 0.016;
    group.add(sheet);
    const edge = new Mesh(new ShapeGeometry(grown(contours, 0.0034)), lit);
    edge.position.z = i * 0.016 - 0.006;
    group.add(edge);
  });

  group.position.set(MAN.x, MAN_FEET - 0.012, MAN.z);
  group.scale.setScalar(MAN.height);
  return group;
}
