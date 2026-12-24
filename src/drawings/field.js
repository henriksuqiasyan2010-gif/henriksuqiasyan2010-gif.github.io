// Снежное поле в разделе Green Rebirth: дальний лес, холмы и передний сугроб.
// Ёлки посетителя добавляет src/sections/planting.js.
import { lerp, seeded } from '../flight/math.js';

const f = (v) => v.toFixed(1);

/** Простая бумажная ёлка одним контуром: для дальнего леса подробности не нужны. */
function plainFir(x, y, h) {
  const tiers = [
    [0.3, 0.13],
    [0.62, 0.21],
    [0.94, 0.28],
  ];
  const right = [];
  const left = [];
  for (const [t, w] of tiers) {
    right.push([x + w * h, y - h + t * h], [x + w * h * 0.42, y - h + (t - 0.03) * h]);
    left.push([x - w * h, y - h + t * h], [x - w * h * 0.42, y - h + (t - 0.03) * h]);
  }
  const points = [[x, y - h], ...right.slice(0, -1), [x + h * 0.04, y - h * 0.05], [x + h * 0.04, y + 6], [x - h * 0.04, y + 6], [x - h * 0.04, y - h * 0.05], ...left.slice(0, -1).reverse()];
  return `M${points.map(([a, b]) => `${f(a)} ${f(b)}`).join('L')}Z`;
}

const hill = (points) => {
  let d = `M0 520L0 ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const reach = (x1 - x0) * 0.45;
    d += `C${f(x0 + reach)} ${y0} ${f(x1 - reach)} ${y1} ${x1} ${y1}`;
  }
  return `${d}L2000 520Z`;
};

const FAR = [[0, 196], [330, 158], [760, 206], [1180, 150], [1620, 198], [2000, 164]];
const MIDDLE = [[0, 268], [420, 300], [900, 232], [1420, 296], [2000, 246]];
const NEAR = [[0, 418], [520, 372], [1080, 430], [1560, 384], [2000, 424]];

const heightAt = (points, x) => {
  const i = Math.max(1, points.findIndex(([px]) => px >= x));
  const [x0, y0] = points[i - 1];
  const [x1, y1] = points[i];
  const t = (x - x0) / (x1 - x0);
  return lerp(y0, y1, t * t * (3 - 2 * t));
};

export function fieldHills() {
  const random = seeded(64);
  const forest = (points, count, low, high) =>
    Array.from({ length: count }, (_, i) => {
      const x = ((i + 0.15 + random() * 0.7) / count) * 2000;
      return plainFir(x, heightAt(points, x) + 5, lerp(low, high, random()));
    }).join('');
  return (
    `<svg class="field__hills" viewBox="0 0 2000 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">` +
    `<path class="field__forest field__forest--far" d="${forest(FAR, 34, 40, 92)}"/><path class="field__hill field__hill--far" d="${hill(FAR)}"/>` +
    `<path class="field__forest" d="${forest(MIDDLE.slice(0, 5), 11, 74, 124)}"/><path class="field__hill" d="${hill(MIDDLE)}"/>` +
    `<path class="field__hill field__hill--near" d="${hill(NEAR)}"/></svg>`
  );
}

/** Точность SLT точками: 13 из 20 — это и есть 65%. */
export function accuracyDots() {
  return Array.from({ length: 20 }, (_, i) => `<i${i < 13 ? ' class="on"' : ''}></i>`).join('');
}
