// Качество картинки. Выбираем ступень по устройству, а дальше следим за
// скоростью кадров и спускаемся, если устройство не справляется.
// Вверх не поднимаемся: иначе картинка «прыгала» бы туда-сюда.
import { ADAPTIVE, QUALITY } from '../config.js';

/** С какой ступени начать на этом устройстве. */
export function initialLevel({ memory = 8, cores = 8, touch = false, software = false }) {
  if (software) return 3;
  if (memory <= 2 || cores <= 2) return 2;
  if (memory <= 4 || cores <= 4) return touch ? 2 : 1;
  return touch ? 1 : 0;
}

/**
 * Следит за временем кадров. frame(ms) возвращает новую ступень, когда пора
 * снизить качество, и null, когда всё в порядке.
 */
export function createGovernor(level, settings = ADAPTIVE, last = QUALITY.length - 1) {
  let current = level;
  let sum = 0;
  let count = 0;
  let strikes = 0;
  let pauses = 0; // очень длинные кадры подряд
  const reset = () => {
    sum = 0;
    count = 0;
  };
  const drop = (steps) => {
    reset();
    strikes = 0;
    pauses = 0;
    if (current >= last) return null;
    current = Math.min(last, current + steps);
    return current;
  };
  return {
    get level() {
      return current;
    },
    /** Забыть накопленное: после паузы или смены размера окна. */
    reset: () => {
      reset();
      strikes = 0;
      pauses = 0;
    },
    frame(ms) {
      if (ms > settings.ignoreMs) {
        reset();
        pauses++;
        return pauses >= settings.pausesInRow ? drop(2) : null;
      }
      pauses = 0;
      sum += ms;
      count++;
      // если совсем медленно, не ждём полного окна кадров
      const enough = count >= settings.windowFrames || (count >= 8 && sum > settings.windowFrames * settings.slowMs * 1.5);
      if (!enough) return null;
      const average = sum / count;
      reset();
      if (average <= settings.slowMs) {
        strikes = 0;
        return null;
      }
      strikes++;
      const terrible = average > settings.verySlowMs;
      if (strikes < settings.strikes && !terrible) return null;
      return drop(terrible ? 2 : 1);
    },
  };
}
