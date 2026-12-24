// Границы между светлыми и тёмными частями страницы: сосульки свисают сверху,
// из раздела в раздел. Цвета задаёт CSS, здесь только формы.
import { seeded } from '../flight/math.js';

const WIDTH = 2560; // с запасом для широких мониторов: лишнее просто обрезается
const f = (v) => v.toFixed(1);

/** Ряд сосулек одной строкой пути. Верхний край уходит за границу блока. */
function icicleRow(random, { gap, min, max, thick }) {
  let d = `M0 -4`;
  let x = 0;
  while (x < WIDTH) {
    const width = gap * (0.55 + random() * 0.9);
    // длинных сосулек мало, коротких много
    const long = min + (max - min) * random() ** 2.1;
    const half = Math.min(width * 0.46, thick * (0.62 + (long / max) * 0.6));
    const mid = x + width / 2;
    const lean = (random() - 0.5) * 3;
    const lip = 13 + random() * 8;
    d +=
      `L${f(x)} ${f(lip * 0.72)}` +
      `Q${f(mid - half)} ${f(lip)} ${f(mid - half * 0.82)} ${f(lip + long * 0.16)}` +
      `Q${f(mid - half * 0.34 + lean * 0.4)} ${f(lip + long * 0.62)} ${f(mid + lean)} ${f(lip + long)}` +
      `Q${f(mid + half * 0.4 + lean * 0.4)} ${f(lip + long * 0.6)} ${f(mid + half * 0.84)} ${f(lip + long * 0.15)}` +
      `Q${f(mid + half)} ${f(lip)} ${f(x + width)} ${f(lip * 0.72)}`;
    x += width;
  }
  return `${d}L${WIDTH} -4Z`;
}

/** Три ряда: задние сосульки длинные и редкие, передние короткие и частые. */
export function icicles() {
  const back = icicleRow(seeded(41), { gap: 58, min: 26, max: 176, thick: 13 });
  const middle = icicleRow(seeded(17), { gap: 46, min: 18, max: 128, thick: 11 });
  const front = icicleRow(seeded(29), { gap: 38, min: 10, max: 92, thick: 10 });
  return (
    `<svg class="icicles" viewBox="0 0 ${WIDTH} 200" width="${WIDTH}" height="200" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">` +
    `<path class="icicles__back" d="${back}"/><path class="icicles__middle" d="${middle}"/><path class="icicles__front" d="${front}"/></svg>`
  );
}
