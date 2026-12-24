// Проверяем позу человека по самим контурам: руки сложены на груди,
// ни одна рука не поднята.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAN_LAYERS } from '../src/flight/man-shape.js';
import { parsePath } from '../src/flight/man.js';

const points = (d) => parsePath(d).flatMap((contour) => contour.getPoints(12));
const range = (list, axis) => {
  const values = list.map((point) => point[axis]);
  return [Math.min(...values), Math.max(...values)];
};
const all = MAN_LAYERS.flatMap(({ d }) => points(d));
const arms = MAN_LAYERS.filter(({ id }) => /^(arm|hand)/.test(id));

test('фигура стоит на нуле, рост ровно единица', () => {
  const [feet, top] = range(all, 'y');
  assert.ok(Math.abs(feet) < 0.004, `подошвы на ${feet}`);
  assert.ok(Math.abs(top - 1) < 0.004, `макушка на ${top}`);
});

test('руки перекрещены перед грудью', () => {
  const [under, over] = ['arm-under', 'arm-over'].map((id) => range(points(MAN_LAYERS.find((layer) => layer.id === id).d), 'x'));
  // каждое предплечье переходит через середину груди на другую сторону
  assert.ok(Math.min(under[0], over[0]) < -0.1 && Math.max(under[1], over[1]) > 0.1, 'локти по разные стороны');
  assert.ok(over[0] < 0 && over[1] > 0 && under[0] < 0 && under[1] > 0, 'предплечья пересекают середину');
  const order = MAN_LAYERS.map(({ id }) => id);
  assert.ok(order.indexOf('arm-under') < order.indexOf('arm-over') && order[0] === 'body', 'руки лежат поверх тела');
});

test('ни рука, ни палец не подняты: всё между плечами и поясом', () => {
  assert.ok(arms.length >= 3);
  for (const { id, d } of arms) {
    const [low, high] = range(points(d), 'y');
    assert.ok(low > 0.55 && high < 0.8, `${id}: от ${low.toFixed(2)} до ${high.toFixed(2)}`);
  }
});

test('выше плеч только голова: ни один слой не торчит над ней или сбоку', () => {
  for (const { id, d } of MAN_LAYERS) {
    const high = points(d).filter(({ y }) => y > 0.84);
    for (const { x } of high) assert.ok(Math.abs(x) < 0.1, `${id}: x=${x.toFixed(2)}`);
  }
});

test('кисть лежит вдоль рукава, а не торчит вверх', () => {
  for (const { id, d } of arms.filter((layer) => layer.id.startsWith('hand'))) {
    const list = points(d);
    const [left, right] = range(list, 'x');
    const [low, high] = range(list, 'y');
    assert.ok(high - low < 0.09, `${id}: высота ${(high - low).toFixed(3)}`);
    if (id === 'hand') assert.ok(right - left > (high - low) * 1.3, 'ладонь вытянута в сторону');
  }
});
