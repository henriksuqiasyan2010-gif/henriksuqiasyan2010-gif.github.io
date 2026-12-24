// Математика знака. Здесь нет ни Three.js, ни браузера — только числа,
// поэтому файл легко проверить тестами (tests/glyph.test.js).
//
// Знак — это ломаная линия с круглыми концами. Любой контур вокруг него —
// множество точек на одинаковом расстоянии от этой ломаной. Поэтому всё
// строится из одной функции расстояния: и сам знак, и слои бумаги вокруг.

/** Сколько пикселей картинки 1024×1024 приходится на единицу 3D-мира. */
export const PX = 100;

/** Центр знака на картинке: он становится нулём координат мира. */
const CENTER = [512, 514];

export const toWorld = ([x, y]) => [(x - CENTER[0]) / PX, (CENTER[1] - y) / PX];

// Вершины сняты с image.png: подогнаны по светлой кромке, ошибка меньше
// половины пикселя. Числа из задания были примерными, наклонная часть
// на самом деле на 8–15 пикселей левее.
export const VERTICES = {
  trunkTop: [225.5, 357],
  trunkBottom: [225.5, 767.3],
  branchStart: [225.5, 552.5],
  elbowLow: [447.5, 552.5],
  elbowHigh: [532.5, 342],
  armEnd: [798.6, 261],
};

/** Отрезки знака в координатах картинки (нужны для SVG). */
export const SEGMENTS_PX = [
  [VERTICES.trunkTop, VERTICES.trunkBottom],
  [VERTICES.branchStart, VERTICES.elbowLow],
  [VERTICES.elbowLow, VERTICES.elbowHigh],
  [VERTICES.elbowHigh, VERTICES.armEnd],
];

/** Те же отрезки в координатах мира. */
export const SEGMENTS = SEGMENTS_PX.map(([a, b]) => [toWorld(a), toWorld(b)]);

/** Радиусы, снятые с картинки, в единицах мира. */
export const RADII = {
  window: 0.523, // край окна внутри светлой кромки
  rim: 0.563, // внешний край светлой кромки
  firstSheet: 0.74, // отсюда начинается первая серая полоса
  step: 0.27, // шаг контуров: 27 пикселей
  inkLine: 0.14, // тонкая линия на чёрной полосе
};

/** Прямоугольник, в который вписан знак, на картинке. */
export const BOUNDS_PX = {
  x: VERTICES.trunkTop[0] - RADII.rim * PX,
  y: VERTICES.armEnd[1] - RADII.rim * PX,
  width: VERTICES.armEnd[0] - VERTICES.trunkTop[0] + 2 * RADII.rim * PX,
  height: VERTICES.trunkBottom[1] - VERTICES.armEnd[1] + 2 * RADII.rim * PX,
};

/** Ближайшая к точке (x, y) точка отрезка и расстояние до неё. */
function footOn([a, b], x, y) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  const fx = a[0] + dx * t;
  const fy = a[1] + dy * t;
  return { fx, fy, d: Math.hypot(x - fx, y - fy) };
}

/** Расстояние от точки до оси знака. Внутри знака оно меньше RADII.rim. */
export function distance(x, y) {
  let best = Infinity;
  for (const s of SEGMENTS) best = Math.min(best, footOn(s, x, y).d);
  return best;
}

/**
 * Контур на расстоянии r от оси знака: замкнутый список точек против часовой
 * стрелки. Идём вдоль границы маленькими шагами; если другой отрезок оказался
 * ближе, точно находим место стыка и дальше идём уже вдоль него. Так острые
 * внутренние углы (как «галочка» сверху на картинке) получаются острыми.
 */
export function outline(r, maxStep = 0.2) {
  const step = Math.min(maxStep, Math.max(0.03, r * 0.062));
  const start = [SEGMENTS[0][1][0], SEGMENTS[0][1][1] - r];
  const points = [start];
  let seg = 0;
  let p = start;

  // точка контура текущего отрезка, если сдвинуться вдоль него на s
  const slide = (from, s, h) => {
    const f = footOn(SEGMENTS[s], from[0], from[1]);
    const nx = (from[0] - f.fx) / f.d;
    const ny = (from[1] - f.fy) / f.d;
    const x = from[0] - ny * h;
    const y = from[1] + nx * h;
    const g = footOn(SEGMENTS[s], x, y);
    return [g.fx + ((x - g.fx) / g.d) * r, g.fy + ((y - g.fy) / g.d) * r];
  };
  const closerThan = (q, s) => footOn(SEGMENTS[s], q[0], q[1]).d < r - 1e-7;

  for (let guard = 0; guard < 20000; guard++) {
    let q = slide(p, seg, step);
    let next = seg;
    let cut = step;
    for (let s = 0; s < SEGMENTS.length; s++) {
      if (s === seg || !closerThan(q, s)) continue;
      // делим шаг пополам, пока не попадём точно в стык двух контуров
      let lo = 0;
      let hi = step;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (closerThan(slide(p, seg, mid), s)) hi = mid;
        else lo = mid;
      }
      if (hi <= cut) {
        cut = hi;
        next = s;
      }
    }
    if (next !== seg) {
      q = slide(p, seg, cut);
      seg = next;
    }
    if (points.length > 8 && Math.hypot(q[0] - start[0], q[1] - start[1]) < step * 0.9) break;
    points.push(q);
    p = q;
  }
  return dropStraight(points);
}

/** Убираем точки, лежащие на прямой: форма та же, треугольников меньше. */
function dropStraight(points) {
  const n = points.length;
  return points.filter((b, i) => {
    const a = points[(i + n - 1) % n];
    const c = points[(i + 1) % n];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]);
    return Math.abs(cross) > size * 1e-5;
  });
}

/**
 * Равномерные отметки вдоль контура — места для чёрточек и ромбов.
 * Число отметок подбирается так, чтобы узор замкнулся без шва.
 */
export function marksAlong(points, spacing) {
  const lengths = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const total = lengths.reduce((sum, l) => sum + l, 0);
  const count = Math.max(1, Math.round(total / spacing));
  const marks = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / count;
    while (passed + lengths[i] < target) passed += lengths[i++];
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const t = (target - passed) / lengths[i];
    marks.push({
      x: a[0] + (b[0] - a[0]) * t,
      y: a[1] + (b[1] - a[1]) * t,
      tx: (b[0] - a[0]) / lengths[i],
      ty: (b[1] - a[1]) / lengths[i],
    });
  }
  return marks;
}

/** Радиусы отверстий во всех листах бумаги: серый, чёрный, серый, чёрный… */
export function sheetRadii(count) {
  return Array.from({ length: count }, (_, i) => (i === 0 ? RADII.rim : RADII.firstSheet + RADII.step * (i - 1)));
}
