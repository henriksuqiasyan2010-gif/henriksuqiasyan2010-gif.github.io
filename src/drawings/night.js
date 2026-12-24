// Ночной пейзаж в разделе Contact: те же Арарат и человек, что в полёте,
// только плоской картинкой и под звёздами.
import { ARARAT_PARTS } from '../flight/ararat-shape.js';
import { MAN_LAYERS } from '../flight/man-shape.js';
import { seeded } from '../flight/math.js';

const NIGHT = { '#8459d2': '#2b1558', '#7447c2': '#221047', '#f1e9ff': '#8f6fc9', '#c6a9f2': '#5a3d95', '#9a72df': '#25114d' };

/** Звёздное небо: точки одного размера собраны в один контур. */
export function stars() {
  const random = seeded(2010);
  const sizes = [
    { r: 0.7, count: 150, name: 'small' },
    { r: 1.15, count: 60, name: 'middle' },
    { r: 1.8, count: 18, name: 'big' },
  ];
  const layers = sizes.map(({ r, count, name }) => {
    let d = '';
    for (let i = 0; i < count; i++) d += `M${(random() * 1600).toFixed(0)} ${(random() * 900).toFixed(0)}h.01`;
    return `<path class="stars__${name}" d="${d}" stroke-width="${r * 2}"/>`;
  });
  return `<svg class="stars" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${layers.join('')}</svg>`;
}

export function ararat() {
  const mountain = ARARAT_PARTS.map(
    ({ color, points }) =>
      `<path fill="${NIGHT[color]}" d="M${points.map(([x, y]) => `${(x * 200).toFixed(1)} ${(-y * 200).toFixed(1)}`).join('L')}Z"/>`,
  ).join('');
  // preserveAspectRatio="none": на телефоне горы становятся у́же, но обе
  // вершины остаются на экране
  return `<svg class="ararat" viewBox="-900 -210 1560 214" preserveAspectRatio="none" aria-hidden="true" focusable="false">${mountain}</svg>`;
}

export function man() {
  const sheets = MAN_LAYERS.map(({ d }) => `<path d="${d}"/>`).join('');
  // тень на снегу, чтобы он стоял на земле, а не висел над ней
  const shadow = '<path class="man__shadow" d="M104 -6 C104 8 40 22 -70 34 C-190 46 -330 44 -322 30 C-312 16 -180 -14 -60 -20 C30 -24 104 -20 104 -6Z"/>';
  return `<svg class="man" viewBox="-180 -1010 360 1016" aria-hidden="true" focusable="false">${shadow}${sheets}</svg>`;
}
