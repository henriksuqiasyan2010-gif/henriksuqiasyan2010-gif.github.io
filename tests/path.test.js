// Проверяем полёт камеры числами: она летит только вперёд, без рывков,
// проходит точно в прорези контуров и не задевает ни снег, ни человека.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT } from '../src/config.js';
import { RADII, distance, sheetRadii } from '../src/flight/glyph.js';
import { SHEETS, sheetZ } from '../src/flight/layers-config.js';
import { CAMERA_START, MAN, MAN_FEET, groundAt, poseAt } from '../src/flight/path.js';

const STEPS = 1000;
const flight = (narrow) => Array.from({ length: STEPS + 1 }, (_, i) => ({ p: i / STEPS, ...poseAt(i / STEPS, narrow) }));
const direction = ({ position, target }) => {
  const d = target.map((v, i) => v - position[i]);
  const length = Math.hypot(...d);
  return d.map((v) => v / length);
};
const angle = (a, b) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;

for (const [screen, narrow] of [['компьютер', 0], ['телефон', 1]]) {
  test(`${screen}: в начале виден весь знак, в конце камера в лесу`, () => {
    const path = flight(narrow);
    assert.deepEqual(path[0].position, [0, 0, CAMERA_START]);
    assert.equal(path[0].free, 0);
    assert.equal(path.at(-1).free, 1);
    assert.ok(path.at(-1).position[2] < MAN.z - 3, 'в конце камера уже позади человека');
  });

  test(`${screen}: камера летит только вперёд и поворачивает плавно`, () => {
    const path = flight(narrow);
    for (let i = 1; i <= STEPS; i++) {
      const [a, b] = [path[i - 1], path[i]];
      assert.ok(b.position[2] < a.position[2], `камера пятится на p=${b.p}`);
      const step = Math.hypot(...b.position.map((v, k) => v - a.position[k]));
      assert.ok(step < 0.075, `рывок ${step.toFixed(3)} на p=${b.p}`);
      assert.ok(angle(direction(a), direction(b)) < 0.35, `резкий поворот на p=${b.p}`);
    }
  });

  test(`${screen}: камера проходит в прорезь каждого слоя бумаги`, () => {
    const radii = sheetRadii(SHEETS.count);
    const path = flight(narrow);
    for (let i = 0; i < SHEETS.count; i++) {
      const z = sheetZ(i);
      if (z >= CAMERA_START) continue;
      const { position } = path.find((point) => point.position[2] <= z);
      const room = (i === 0 ? RADII.window : radii[i]) - distance(position[0], position[1]);
      assert.ok(room > 0.12, `слой ${i}: до края всего ${room.toFixed(2)}`);
    }
  });

  test(`${screen}: камера не задевает снег и человека`, () => {
    for (const { p, position } of flight(narrow)) {
      const [x, y, z] = position;
      if (z < 0) assert.ok(y - groundAt(x, z) > 0.3, `слишком низко на p=${p}`);
      const gap = Math.hypot(x - MAN.x, z - MAN.z) - MAN.height * 0.16; // от камеры до его локтя
      assert.ok(gap > 0.1, `до человека всего ${gap.toFixed(2)} на p=${p}`);
    }
  });
}

test('человек в кадре, пока камера к нему летит', () => {
  // половина угла обзора по горизонтали: 1440×900 и 390×844
  const half = { 0: Math.atan(Math.tan((FLIGHT.fovWide * Math.PI) / 360) * 1.6), 1: Math.atan(Math.tan((FLIGHT.fovNarrow * Math.PI) / 360) * (390 / 844)) };
  for (const narrow of [0, 1]) {
    for (const pose of flight(narrow).filter(({ p }) => p > 0.4 && p < 0.62)) {
      const look = direction(pose);
      const man = direction({ position: pose.position, target: [MAN.x, MAN_FEET + MAN.height * 0.7, MAN.z] });
      const side = Math.abs(Math.atan2(look[0], -look[2]) - Math.atan2(man[0], -man[2]));
      assert.ok(side < half[narrow], `человек за краем кадра на p=${pose.p}, narrow=${narrow}`);
    }
  }
});
