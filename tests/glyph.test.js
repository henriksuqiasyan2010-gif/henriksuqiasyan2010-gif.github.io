// Проверяем математику знака: контуры лежат точно на своём расстоянии,
// замкнуты и не перекручены.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDS_PX, RADII, SEGMENTS, distance, marksAlong, outline, sheetRadii } from '../src/flight/glyph.js';

const area = (pts) =>
  pts.reduce((s, [x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    return s + (x * y2 - x2 * y) / 2;
  }, 0);

test('каждая точка контура лежит ровно на расстоянии r от оси знака', () => {
  for (const r of sheetRadii(18)) {
    for (const [x, y] of outline(r)) assert.ok(Math.abs(distance(x, y) - r) < 1e-5, `r=${r}: ${distance(x, y)}`);
  }
});

test('контур замкнут, обходится против часовой стрелки и не пересекает соседний', () => {
  let previous = 0;
  for (const r of sheetRadii(18)) {
    const pts = outline(r);
    const a = area(pts);
    assert.ok(a > previous, `площадь должна расти: r=${r}, ${a} <= ${previous}`);
    previous = a;
    const [first, last] = [pts[0], pts.at(-1)];
    assert.ok(Math.hypot(first[0] - last[0], first[1] - last[1]) < 1.6, `разрыв в контуре r=${r}`);
  }
});

test('контур совпадает с габаритами знака на картинке', () => {
  const pts = outline(RADII.rim);
  const width = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
  const height = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
  assert.ok(Math.abs(width * 100 - BOUNDS_PX.width) < 0.5);
  assert.ok(Math.abs(height * 100 - BOUNDS_PX.height) < 0.5);
});

test('внутренний угол между стволом и веткой остаётся острым', () => {
  const r = 0.74;
  // точка, где правый край ствола встречается с верхним краем ветки
  const corner = [SEGMENTS[0][0][0] + r, SEGMENTS[1][0][1] + r];
  const nearest = Math.min(...outline(r).map(([x, y]) => Math.hypot(x - corner[0], y - corner[1])));
  assert.ok(nearest < 1e-4, `угол срезан на ${nearest}`);
});

test('отметки вдоль контура идут через равные промежутки и замыкаются без шва', () => {
  const pts = outline(0.87, 0.03);
  const marks = marksAlong(pts, 0.116);
  const gaps = marks.map((m, i) => {
    const n = marks[(i + 1) % marks.length];
    return Math.hypot(n.x - m.x, n.y - m.y);
  });
  // хорда на дуге и в углу чуть короче дуги, поэтому допуск только сверху строгий
  assert.ok(Math.max(...gaps) < 0.12, `самый большой промежуток ${Math.max(...gaps)}`);
  assert.ok(marks.length > 150);
});
