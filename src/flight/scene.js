// Двигатель полёта: собирает сцену, ставит камеру и рисует кадры.
// Ничего не знает о странице: ему дают холст, место для знака и долю полёта.
import { ColorManagement, LinearSRGBColorSpace, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { COLORS, FLIGHT, QUALITY } from '../config.js';
import { BOUNDS_PX, PX } from './glyph.js';
import { createLayers } from './layers.js';
import { createMan } from './man.js';
import { lerp, smoothstep } from './math.js';
import { createOrnaments } from './ornaments.js';
import { CAMERA_START, poseAt } from './path.js';
import { createGovernor, initialLevel } from './quality.js';
import { createSharedUniforms } from './shared.js';
import { createWeather } from './weather.js';
import { createWorld } from './world.js';

// Цвета берём ровно как на картинке, без пересчёта в «физический» свет.
ColorManagement.enabled = false;

const COMPILE_LIMIT = 6000; // мс: дольше шейдеры не ждём, рисуем как есть

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const isSoftware = (gl) => {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return /swiftshader|llvmpipe|software|basic render/i.test(String(name));
};

/**
 * Сцена собирается по частям с паузами: между ними страница успевает ответить
 * на нажатия и прокрутку, поэтому во время загрузки ничего не замирает.
 *
 * @param canvas холст
 * @param getLayout функция: размеры сцены и место знака в пикселях
 * @param still true — неподвижный кадр (уменьшение движения)
 * @param onFrame вызывается после каждого кадра с долей полёта
 * @param onLost вызывается, если браузер отобрал у нас WebGL
 * @param onRestored вызывается, когда браузер его вернул
 */
export async function createFlightScene({ canvas, getLayout, still = false, onFrame, onLost, onRestored }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(COLORS.night, 1);
  // проверка шейдеров останавливает страницу, поэтому она нужна только при разработке
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const shared = createSharedUniforms();
  await wait(0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.04, 140);
  const world = createWorld(shared);
  await wait(0);
  const layers = await createLayers(shared, () => wait(0));
  await wait(0);
  const ornaments = createOrnaments(shared, CAMERA_START);
  const weather = createWeather(shared);
  scene.add(layers, ornaments.group, world.group, createMan(shared), weather.group);
  await wait(0);
  await Promise.race([renderer.compileAsync(scene, camera), wait(COMPILE_LIMIT)]);

  const governor = createGovernor(
    initialLevel({
      memory: navigator.deviceMemory,
      cores: navigator.hardwareConcurrency,
      touch: matchMedia('(pointer: coarse)').matches,
      software: isSoftware(renderer.getContext()),
    }),
  );

  let layout = getLayout();
  let progress = 0; // где камера сейчас
  let goal = 0; // куда её зовёт прокрутка
  let time = 0;
  let last = 0;
  let running = false;
  let dirty = true; // неподвижный кадр устарел, его надо нарисовать заново
  let frameId = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const target = new Vector3();

  function applyQuality(level) {
    const quality = QUALITY[level];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dpr));
    renderer.setSize(layout.width, layout.height, false);
    for (const part of [world, ornaments, weather]) part.setQuality(quality);
    canvas.dataset.quality = quality.name;
  }

  function placeCamera() {
    const { width, height, sign } = layout;
    const narrow = 1 - smoothstep(0.62, 1.25, width / height);
    const pose = poseAt(progress, narrow);

    // На первом экране знак должен попасть ровно в отведённое ему место.
    // Поворачивать для этого камеру нельзя (исказятся слои), поэтому сдвигаем
    // сам кадр, как в фотоаппарате со сдвижным объективом.
    const pixelsPerUnit = Math.max(1, sign.width) / (BOUNDS_PX.width / PX);
    const signFov = 2 * Math.atan(height / pixelsPerUnit / 2 / CAMERA_START);
    const flightFov = (lerp(FLIGHT.fovWide, FLIGHT.fovNarrow, narrow) * Math.PI) / 180;
    camera.fov = (lerp(signFov, flightFov, pose.free) * 180) / Math.PI;
    camera.aspect = width / height;
    const keep = 1 - pose.free;
    camera.setViewOffset(
      width,
      height,
      (width / 2 - (sign.left + sign.width / 2)) * keep,
      (height / 2 - (sign.top + sign.height / 2)) * keep,
      width,
      height,
    );

    // лёгкое покачивание и ответ на мышь: видно, что слои настоящие
    const alive = still ? 0 : 1;
    const calm = lerp(1, 0.16, smoothstep(0, 0.4, progress));
    camera.position.set(
      pose.position[0] + alive * calm * (Math.sin(time * 0.33) * 0.2 + pointer.x * 0.95),
      pose.position[1] + alive * calm * (Math.sin(time * 0.27 + 1) * 0.1 - pointer.y * 0.6),
      pose.position[2],
    );
    target.fromArray(pose.target);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    shared.uTime.value = time;
    shared.uProgress.value = progress;
    shared.uCamera.value.copy(camera.position);
    shared.uOutside.value = Math.max(camera.position.z, 0);
    // на широком экране туман лежит ниже кадра, поэтому на старте он приподнят
    shared.uFogLift.value = (1 - narrow) * (1 - smoothstep(0, 0.3, progress));
    shared.uFlood.value = smoothstep(FLIGHT.floodStart, 1, progress);
    shared.uPixel.value = (layout.height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    world.update(progress);
  }

  function draw() {
    placeCamera();
    renderer.render(scene, camera);
    dirty = false;
    onFrame?.(progress);
  }

  function loop(now) {
    if (!running) return;
    frameId = requestAnimationFrame(loop);
    const ms = last ? now - last : 16;
    last = now;
    const dt = Math.min(ms, 100) / 1000;
    time += dt;
    progress += (goal - progress) * (1 - Math.exp(-dt * FLIGHT.damping));
    if (Math.abs(goal - progress) < 0.00005) progress = goal;
    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3.2));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3.2));
    // смена качества стирает холст, поэтому она идёт до рисования, а не после
    const lower = governor.frame(ms);
    if (lower !== null) applyQuality(lower);
    draw();
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stop();
    onLost?.();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    applyQuality(governor.level);
    draw();
    onRestored?.();
  });

  function start() {
    if (still) {
      if (dirty) draw();
      return;
    }
    if (running) return;
    running = true;
    last = 0;
    governor.reset();
    frameId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frameId);
  }

  layout = getLayout();
  applyQuality(governor.level);
  draw();

  return {
    start,
    stop,
    /** Куда должна прийти камера. instant — без плавной догонялки. */
    setProgress(value, instant = false) {
      if (still && value !== progress) dirty = true;
      goal = value;
      if (instant || still) progress = value;
    },
    get progress() {
      return progress;
    },
    /** Включить или выключить движение. Рисовать снова начнёт следующий start(). */
    setStill(value) {
      if (value === still) return;
      still = value;
      dirty = true;
      stop();
    },
    setPointer(x, y) {
      pointer.tx = x;
      pointer.ty = y;
    },
    resize() {
      layout = getLayout();
      applyQuality(governor.level); // заодно учитывает новую чёткость экрана
      governor.reset();
      draw();
    },
    /** Для проверок: зафиксировать время и нарисовать один кадр. */
    freeze(p, t = 4) {
      stop();
      time = t;
      progress = goal = p;
      pointer.x = pointer.y = 0;
      draw();
    },
    info: () => ({ ...renderer.info.render, quality: canvas.dataset.quality }),
  };
}
