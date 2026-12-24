// Green Rebirth: нажатие на снег сажает ёлку с табличкой.
import { FIR_KINDS } from '../drawings/fir.js';
import { clamp01, lerp } from '../flight/math.js';

const TREE_LIMIT = 40; // больше не нужно: ёлки начнут закрывать друг друга
const SNOW_TOP = 0.5; // выше этой доли поля — дальний лес, там не сажаем
const SNOW_BOTTOM = 0.94;
const DEFAULT_NAME = 'You';

export function setupPlanting() {
  const snow = document.querySelector('[data-field]');
  const form = document.querySelector('[data-field-form]');
  const input = form.querySelector('input');
  const status = document.querySelector('[data-field-status]');
  const trees = [];
  let planted = 0; // сколько посажено всего: от этого зависит вид ёлки
  let unnamed = false; // последнюю ёлку посадили с пустым полем имени

  function plant(x, y, name, fresh = true) {
    const depth = clamp01((y - SNOW_TOP) / (SNOW_BOTTOM - SNOW_TOP)); // 0 — далеко, 1 — у самого края
    const tree = document.createElement('div');
    tree.className = fresh ? 'tree is-new' : 'tree';
    tree.style.left = `${x * 100}%`;
    tree.style.top = `${lerp(SNOW_TOP, SNOW_BOTTOM, depth) * 100}%`;
    tree.style.zIndex = String(1 + Math.round(depth * 100)); // ближние ёлки закрывают дальние
    tree.style.setProperty('--near', lerp(0.5, 1, depth).toFixed(3));
    const kind = planted++ % FIR_KINDS;
    tree.innerHTML = `<svg class="tree__fir" viewBox="0 -4 150 236" aria-hidden="true"><use href="#fir-${kind}"/></svg><span class="tree__plate"></span>`;
    tree.lastElementChild.textContent = name;
    snow.append(tree);
    trees.push({ x, y: depth, element: tree });
    // первая ёлка — моя, её не убираем
    if (trees.length > TREE_LIMIT) trees.splice(1, 1)[0].element.remove();
  }

  const nameNow = () => input.value.trim() || DEFAULT_NAME;
  const plantYours = (x, y) => {
    plant(x, y, nameNow());
    unnamed = !input.value.trim();
    status.textContent = `Tree planted. The plate says ${nameNow()}.`;
  };

  /** Для кнопки: из нескольких случайных мест берём самое свободное. */
  function freePlace() {
    let best = null;
    for (let i = 0; i < 14; i++) {
      const spot = { x: lerp(0.08, 0.92, Math.random()), y: Math.random() };
      const room = Math.min(...trees.map((t) => Math.hypot(t.x - spot.x, (t.y - spot.y) * 0.4)));
      if (!best || room > best.room) best = { ...spot, room };
    }
    return [best.x, lerp(SNOW_TOP, SNOW_BOTTOM, best.y)];
  }

  snow.addEventListener('click', (event) => {
    const box = snow.getBoundingClientRect();
    plantYours((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    plantYours(...freePlace());
  });
  // Имя можно вписать и после посадки: табличка на последней ёлке меняется
  // сразу. Ёлку, у которой имя уже было, новое имя не трогает.
  input.addEventListener('input', () => {
    if (unnamed) trees.at(-1).element.lastElementChild.textContent = nameNow();
  });

  plant(0.7, 0.74, 'Henrik', false);
}
