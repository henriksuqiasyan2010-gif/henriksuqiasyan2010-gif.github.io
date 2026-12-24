// Путь камеры и рельеф. Только числа, без Three.js: положение камеры зависит
// лишь от доли полёта p (0 — виден весь знак, 1 — всё залито светом).
// Проверяется тестами в tests/path.test.js.
import { clamp01, lerp, smoothstep } from './math.js';

/** Расстояние от камеры до знака в начале полёта. */
export const CAMERA_START = 14;

/** Где стоит человек. На старте он виден внизу ствола, как на картинке. */
export const MAN = { x: -4.5, z: -8, height: 0.86 };

/** Середина просеки, по которой летит камера, на глубине z. */
export const laneX = (z) => (z > -8 ? -2.9 + 0.19 * z : -4.42 + 0.085 * (z + 8));

/** Высота снега в точке (x, z). */
export function groundAt(x, z) {
  const off = Math.abs(x - laneX(z));
  const banks = 0.62 * smoothstep(1.3, 7, off);
  const waves = 0.1 * Math.sin(x * 0.9 + z * 0.35) + 0.07 * Math.sin(x * 0.37 - z * 0.8 + 1.3);
  const mound = 0.1 * Math.exp(-((x - MAN.x) ** 2 + (z - MAN.z) ** 2) / 1.6);
  return -4.2 + banks + waves * smoothstep(0.4, 3, off) + mound;
}

export const MAN_FEET = groundAt(MAN.x, MAN.z);

/**
 * Плавная кривая через опорные точки [p, значение]. Кривая монотонная:
 * между точками нет «перелётов», поэтому камера не дёргается назад.
 */
function track(keys) {
  const n = keys.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const tangent = keys.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    if (slope[i - 1] * slope[i] <= 0) return 0;
    const before = keys[i][0] - keys[i - 1][0];
    const after = keys[i + 1][0] - keys[i][0];
    const w1 = 2 * after + before;
    const w2 = after + 2 * before;
    return (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
  });
  return (p) => {
    if (p <= keys[0][0]) return keys[0][1];
    if (p >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (p > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const t = (p - keys[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * keys[i][1] +
      (t3 - 2 * t2 + t) * h * tangent[i] +
      (-2 * t3 + 3 * t2) * keys[i + 1][1] +
      (t3 - t2) * h * tangent[i + 1]
    );
  };
}

// Опорные точки: доля полёта → координата камеры.
const camZ = track([
  [0, CAMERA_START],
  [0.1, 12.6],
  [0.28, 5.2],
  [0.4, 0.4],
  [0.52, -3.0],
  [0.66, -5.75],
  [0.76, -7.5],
  [0.88, -11.2],
  [1, -15.5],
]);
const camX = track([
  [0, 0],
  [0.1, -0.12],
  [0.28, -1.95],
  [0.4, -2.86],
  [0.52, -3.3],
  [0.66, -3.86],
  [0.76, -4.0],
  [0.88, -4.55],
  [1, -5.05],
]);
const camY = track([
  [0, 0],
  [0.1, -0.05],
  [0.28, -1.15],
  [0.4, -1.95],
  [0.52, -2.75],
  [0.66, -3.32],
  [0.76, -3.42],
  [0.88, -3.3],
  [1, -3.05],
]);

/**
 * Положение камеры, точка взгляда и доли эффектов для p.
 * narrow — 1 для узкого телефона, 0 для широкого экрана: на телефоне камера
 * проходит ближе к человеку, иначе он слишком рано уходит за край.
 */
export function poseAt(p, narrow = 0) {
  const t = clamp01(p);
  const x = camX(t) - 0.17 * narrow * smoothstep(0.42, 0.66, t) * smoothstep(0.98, 0.8, t);
  const y = camY(t);
  const z = camZ(t);

  // сначала смотрим на знак, потом на человека, потом вдоль просеки
  const toMan = smoothstep(0.03, 0.33, t);
  const ahead = smoothstep(0.55 + 0.05 * narrow, 0.79, t);
  const manY = MAN_FEET + MAN.height * lerp(1.0, 0.8, smoothstep(0.45, 0.65, t));
  const lookX = lerp(lerp(0, MAN.x, toMan), laneX(z - 14), ahead);
  const lookY = lerp(lerp(0, manY, toMan), y + 1.35, ahead);
  const lookZ = lerp(lerp(0, MAN.z, toMan), z - 14, ahead);

  return {
    position: [x, y, z],
    target: [lookX, lookY, lookZ],
    // 0 — кадр выставлен под знак на первом экране, 1 — свободный полёт
    free: smoothstep(0.02, 0.36, t),
  };
}
