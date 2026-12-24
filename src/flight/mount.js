// Связывает 3D-сцену со страницей: прокрутка ведёт камеру, текст первого
// экрана растворяется, кнопки пропускают или запускают полёт.
//
// Состояние живёт в одном месте — в атрибуте data-flight на <html>:
//   on  — раздел длинный, прокрутка ведёт камеру;
//   off — один экран без полёта (второй визит, уменьшение движения, нет WebGL).
import { FLIGHT } from '../config.js';
import { clamp01, lerp, smoothstep } from './math.js';
import { placeOf, scrollFor } from './place.js';

const RESTORE_WAIT = 4000; // мс: столько ждём, пока браузер вернёт WebGL
const DOUBLE_CLICK = 500; // мс после «Play»: второй щелчок и удержание клавиши не считаются

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let remembered = false;

function remember() {
  if (remembered) return;
  remembered = true;
  try {
    localStorage.setItem(FLIGHT.storageKey, 'yes');
  } catch {
    // память браузера закрыта: полёт просто покажется ещё раз
  }
}

/** Three.js нужен WebGL 2. Проверяем заранее, чтобы не качать 3D зря. */
function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // пробный холст больше не нужен
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function mountFlight() {
  const section = document.querySelector('.flight');
  const stage = section.querySelector('.flight__stage');
  const sign = stage.querySelector('.flight__sign');
  const canvas = stage.querySelector('.flight__canvas');
  const light = stage.querySelector('.flight__light');
  const hero = stage.querySelector('.hero');
  const hint = stage.querySelector('[data-flight-hint]');
  const skipButton = stage.querySelector('[data-flight-skip]');
  const playButton = stage.querySelector('[data-flight-play]');
  // первый абзац About: всё, что ниже него, одинаково с полётом и без него
  const landing = document.querySelector('.about__lead');

  let scene = null;
  let visible = true;
  let autopilot = 0;
  let playedAt = -Infinity;
  let seat = 0; // последняя доля полёта, чтобы вернуть её после поворота экрана

  const isOn = () => root.dataset.flight === 'on';
  /** Сколько пикселей прокрутки занимает полёт. */
  const travel = () => (isOn() ? section.offsetHeight - stage.offsetHeight : 0);
  const landingTop = () => landing.getBoundingClientRect().top + window.scrollY;

  // место на странице, которое верно и с полётом, и без него (см. place.js)
  const page = () => ({ on: isOn(), travel: travel(), landing: landingTop() });
  const place = () => placeOf(page(), window.scrollY);
  const goTo = (saved) => window.scrollTo({ top: scrollFor(page(), saved), behavior: 'instant' });

  const wanted = () => (isOn() ? clamp01(window.scrollY / Math.max(1, travel())) : 0);

  /** Всё, что лежит поверх 3D: текст, кнопки и финальный свет. */
  function paint(p) {
    const text = 1 - smoothstep(0.015, FLIGHT.heroFadeEnd, p);
    hero.style.opacity = hint.style.opacity = text;
    hero.style.visibility = text < 0.04 ? 'hidden' : 'visible';
    hero.style.transform = `scale(${lerp(1, 1.35, clamp01(p / FLIGHT.heroFadeEnd))})`; // камера летит вперёд, текст уходит мимо
    skipButton.style.opacity = 1 - smoothstep(0.8, 0.9, p);
    skipButton.style.visibility = p > 0.9 ? 'hidden' : 'visible';
    light.style.opacity = smoothstep(0.93, 1, p);
  }

  function refresh(instant = false) {
    const goal = wanted();
    seat = goal;
    // goal = 1 бывает и по ссылке сразу на нижний раздел: это ещё не «посмотрел»
    if (visible && goal >= FLIGHT.seenAfter && goal < 1) remember();
    if (!scene) {
      paint(goal);
      return;
    }
    scene.setProgress(goal, instant || !visible);
    if (!visible) {
      scene.stop();
      paint(goal);
    } else if (goal === 1 && scene.progress === 1) {
      scene.stop(); // экран уже залит светом, рисовать нечего
      paint(1);
    } else {
      scene.start();
    }
  }

  function setMode(on) {
    stopAutopilot();
    root.dataset.flight = on ? 'on' : 'off';
    playButton.hidden = on || calm.matches || !scene;
    refresh(true);
  }

  /* ---------- полёт по кнопке: страница прокручивается сама ---------- */

  const INTERRUPT = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

  const justPlayed = () => performance.now() - playedAt < DOUBLE_CLICK;
  const interrupt = (event) => {
    if (!event.repeat && !justPlayed()) stopAutopilot();
  };

  function stopAutopilot() {
    cancelAnimationFrame(autopilot);
    autopilot = 0;
    for (const type of INTERRUPT) window.removeEventListener(type, interrupt);
  }

  function startAutopilot() {
    let passed = 0;
    let last = 0;
    // летим чуть дальше конца полёта, чтобы текст About поднялся к середине экрана
    const end = Math.max(travel(), landingTop() - stage.offsetHeight * 0.22);
    const step = (now) => {
      passed += last ? Math.min(now - last, 250) / 1000 : 0; // длинная пауза не перебрасывает камеру
      last = now;
      const t = clamp01(passed / FLIGHT.replaySeconds);
      // мягкий старт и мягкая посадка
      window.scrollTo({ top: end * lerp(t, smoothstep(0, 1, t), 0.65), behavior: 'instant' });
      if (t < 1) autopilot = requestAnimationFrame(step);
      else stopAutopilot();
    };
    autopilot = requestAnimationFrame(step);
    // любое движение человека сразу возвращает ему управление
    for (const type of INTERRUPT) window.addEventListener(type, interrupt, { passive: true });
  }

  playButton.addEventListener('click', () => {
    setMode(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Фокус не на «Skip»: кнопка стоит на том же месте, и двойной щелчок или
    // долгое нажатие Enter сразу отменили бы полёт.
    stage.focus({ preventScroll: true });
    playedAt = performance.now();
    startAutopilot();
  });

  /* ---------- 3D-сцена ---------- */

  const getLayout = () => {
    const box = stage.getBoundingClientRect();
    const place = sign.getBoundingClientRect();
    return {
      width: box.width,
      height: box.height,
      sign: { left: place.left - box.left, top: place.top - box.top, width: place.width, height: place.height },
    };
  };

  /** WebGL нет совсем: обычная картинка вместо 3D и никакого полёта. */
  function usePicture() {
    scene = null;
    stage.dataset.scene = 'picture';
    keepPlace(() => setMode(false));
    if (sign.querySelector('.flight__still')) return;
    const picture = new Image();
    picture.className = 'flight__still';
    picture.alt = '';
    picture.src = '/media/flight-still.webp';
    sign.append(picture);
  }

  /** Меняет высоту раздела так, чтобы человек остался на том же месте страницы. */
  function keepPlace(change) {
    const saved = place();
    change();
    goTo(saved);
  }

  let built = null; // сцена, даже если сейчас у неё отобрали WebGL
  let waiting = 0;

  /** Телефон отбирает WebGL у фоновых вкладок. Обычно ненадолго, поэтому ждём. */
  function lost() {
    scene = null;
    stopAutopilot();
    playButton.hidden = true;
    stage.dataset.scene = 'waiting'; // пока видна плоская версия знака
    refresh();
    waiting = setTimeout(usePicture, RESTORE_WAIT);
  }

  function restored() {
    clearTimeout(waiting);
    if (built) showScene();
  }

  function showScene() {
    scene = built;
    scene.setStill(calm.matches);
    scene.resize();
    sign.querySelector('.flight__still')?.remove();
    stage.dataset.scene = 'ready';
    playButton.hidden = isOn() || calm.matches;
    refresh(true);
  }

  async function load() {
    if (!hasWebGL()) {
      usePicture();
      return;
    }
    try {
      const { createFlightScene } = await import('./scene.js');
      built = await createFlightScene({
        canvas,
        getLayout,
        still: calm.matches,
        onLost: lost,
        onRestored: restored,
        onFrame: (p) => {
          paint(p);
          if (p === 1) scene?.stop();
        },
      });
    } catch (error) {
      console.info('3D is not available, showing a picture instead:', error?.message);
      usePicture();
      return;
    }
    showScene();
    if (import.meta.env.DEV) window.__flight = scene;
  }

  window.addEventListener('scroll', () => refresh(), { passive: true });
  new ResizeObserver(() => {
    // повернули телефон или растянули окно: остаёмся в той же точке полёта
    if (isOn() && seat > 0 && seat < 1) window.scrollTo({ top: seat * travel(), behavior: 'instant' });
    scene?.resize();
    refresh(true);
  }).observe(stage);
  // окно перенесли на более чёткий экран: размер тот же, а пикселей больше
  const watchDensity = () =>
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        scene?.resize();
        watchDensity();
      },
      { once: true },
    );
  watchDensity();
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting; // записей бывает несколько, верна последняя
    refresh();
  }).observe(stage);
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    scene?.setPointer((event.clientX / stage.clientWidth) * 2 - 1, (event.clientY / stage.clientHeight) * 2 - 1);
  });
  // человек включил уменьшение движения, пока страница открыта
  calm.addEventListener('change', () => {
    scene?.setStill(calm.matches);
    if (calm.matches && isOn()) keepPlace(() => setMode(false));
    playButton.hidden = isOn() || calm.matches || !scene;
    refresh(true);
  });

  refresh(true);
  load();

  return {
    isOn,
    travel,
    place,
    goTo,
    calm: () => calm.matches,
    onSkip: (go) =>
      skipButton.addEventListener('click', () => {
        if (!justPlayed()) go();
      }),
    /** Убрать полёт до следующего нажатия «Play the flight». */
    close: () => {
      remember();
      setMode(false);
    },
  };
}
