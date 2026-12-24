// Рука из точек у SLT: пальцы тянутся к указателю, как точки MediaPipe
// тянутся за настоящей рукой.
import { HAND_LINKS, HAND_POINTS } from '../drawings/hand.js';

const REACH = 46; // насколько далеко может уйти кончик пальца
const FEEL = 420; // с какого расстояния рука замечает указатель
const STIFF = 90; // жёсткость пружины
const DAMP = 13; // как быстро гаснут колебания

// запястье стоит на месте, чем ближе к кончику — тем подвижнее
const freedom = HAND_POINTS.map((_, i) => (i === 0 ? 0 : [0.12, 0.4, 0.72, 1][(i - 1) % 4]));

export function setupHand() {
  const svg = document.querySelector('.hand');
  if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const area = svg.closest('.accuracy');
  const dots = [...svg.querySelectorAll('circle')];
  const lines = [...svg.querySelectorAll('line')];
  const now = HAND_POINTS.map(([x, y]) => ({ x, y, vx: 0, vy: 0 }));
  let pointer = null;
  let frame = 0;
  let last = 0;

  function tick(time) {
    const dt = Math.min(0.032, last ? (time - last) / 1000 : 0.016);
    last = time;
    let energy = 0;
    now.forEach((p, i) => {
      let [x, y] = HAND_POINTS[i];
      if (pointer) {
        const dx = pointer.x - x;
        const dy = pointer.y - y;
        const away = Math.hypot(dx, dy) || 1;
        const pull = freedom[i] * REACH * Math.max(0, 1 - away / FEEL) * Math.min(1, away / 60);
        x += (dx / away) * pull;
        y += (dy / away) * pull;
      }
      p.vx += ((x - p.x) * STIFF - p.vx * DAMP) * dt;
      p.vy += ((y - p.y) * STIFF - p.vy * DAMP) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(x - p.x) + Math.abs(y - p.y);
      dots[i].setAttribute('cx', p.x.toFixed(1));
      dots[i].setAttribute('cy', p.y.toFixed(1));
    });
    HAND_LINKS.forEach(([a, b], i) => {
      lines[i].setAttribute('x1', now[a].x.toFixed(1));
      lines[i].setAttribute('y1', now[a].y.toFixed(1));
      lines[i].setAttribute('x2', now[b].x.toFixed(1));
      lines[i].setAttribute('y2', now[b].y.toFixed(1));
    });
    // рука успокоилась — кадры больше не нужны
    frame = energy > 0.6 ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  area.addEventListener('pointermove', (event) => {
    const box = svg.getBoundingClientRect();
    const [vx, vy, vw] = svg.getAttribute('viewBox').split(' ').map(Number);
    const k = vw / box.width;
    pointer = { x: vx + (event.clientX - box.left) * k, y: vy + (event.clientY - box.top) * k };
    wake();
  });
  for (const type of ['pointerleave', 'pointercancel']) {
    area.addEventListener(type, () => {
      pointer = null;
      wake();
    });
  }
}
