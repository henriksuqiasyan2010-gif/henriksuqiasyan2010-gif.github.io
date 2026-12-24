// Проверяем, что качество снижается само, когда устройство не справляется,
// и не снижается зря.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAPTIVE, QUALITY } from '../src/config.js';
import { createGovernor, initialLevel } from '../src/flight/quality.js';

const run = (governor, ms, frames) => {
  const drops = [];
  for (let i = 0; i < frames; i++) {
    const next = governor.frame(ms);
    if (next !== null) drops.push(next);
  }
  return drops;
};

test('плавные 60 кадров в секунду: качество не трогаем', () => {
  const governor = createGovernor(0);
  assert.deepEqual(run(governor, 16.7, 2000), []);
  assert.equal(governor.level, 0);
});

test('медленные кадры: спускаемся по одной ступени', () => {
  const governor = createGovernor(0);
  assert.deepEqual(run(governor, 42, ADAPTIVE.windowFrames * ADAPTIVE.strikes), [1]);
});

test('ровные 30 кадров в секунду (телефон экономит заряд): качество не трогаем', () => {
  const governor = createGovernor(0);
  assert.deepEqual(run(governor, 33.4, 2000), []);
});

test('очень медленные кадры: сразу на две ступени', () => {
  const governor = createGovernor(0);
  assert.equal(run(governor, 90, 40)[0], 2);
});

test('одна длинная пауза — это переключение вкладки, а не нагрузка', () => {
  const governor = createGovernor(1);
  run(governor, 16.7, 100);
  assert.equal(governor.frame(4000), null);
  assert.deepEqual(run(governor, 16.7, 500), []);
  assert.equal(governor.level, 1);
});

test('несколько длинных пауз подряд — устройство не справляется', () => {
  const governor = createGovernor(1);
  assert.deepEqual(run(governor, 400, ADAPTIVE.pausesInRow), [3]);
});

test('ниже последней ступени не бывает', () => {
  const governor = createGovernor(0);
  run(governor, 120, 3000);
  assert.equal(governor.level, QUALITY.length - 1);
});

test('каждая следующая ступень легче: меньше чёткость, деревьев, снега', () => {
  for (let i = 1; i < QUALITY.length; i++) {
    for (const key of ['dpr', 'trees', 'snow', 'fog', 'flakes']) assert.ok(QUALITY[i][key] <= QUALITY[i - 1][key], `${QUALITY[i].name}: ${key}`);
  }
  assert.ok(QUALITY.at(-1).trees > 0 && QUALITY.at(-1).snow > 0, 'лес и снег остаются даже на самом слабом устройстве');
});

test('каждая ступень кому-то нужна: сильный компьютер начинает с самой лучшей', () => {
  assert.equal(initialLevel({ memory: 8, cores: 8 }), 0);
});

test('слабое устройство начинает с более лёгкой картинки', () => {
  const strong = initialLevel({ memory: 8, cores: 8 });
  const phone = initialLevel({ memory: 4, cores: 8, touch: true });
  const weak = initialLevel({ memory: 2, cores: 4, touch: true });
  const software = initialLevel({ software: true });
  assert.ok(strong < phone && phone <= weak && weak < software, `${strong} ${phone} ${weak} ${software}`);
});
