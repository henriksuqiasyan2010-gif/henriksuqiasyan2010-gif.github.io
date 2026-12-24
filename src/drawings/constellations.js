// Созвездия навыков: рука (SLT), дверь (Inview) и ель (Green Rebirth).
// Большие звёзды — настоящие кнопки, маленькие безымянные звёзды и линии —
// рисунок под ними.
import { CONSTELLATIONS, SMALL_STARS } from '../content/skills.js';
import { HAND_LINKS, HAND_POINTS } from './hand.js';

const BOX = [360, 440];

// приоткрытая дверь: рама и створка, которая уходит вперёд
const DOOR_POINTS = [[74, 84], [222, 84], [222, 384], [74, 384], [312, 46], [312, 428], [290, 242], [74, 234], [148, 84], [222, 234], [148, 384], [312, 140], [312, 334]];
const DOOR_LINKS = [[0, 8], [8, 1], [1, 9], [9, 2], [2, 10], [10, 3], [3, 7], [7, 0], [1, 4], [4, 11], [11, 12], [12, 5], [5, 2]];

const FIR_POINTS = [
  [180, 58], [226, 150], [204, 150], [262, 246], [224, 246], [304, 350], [202, 350], [202, 404], [158, 404], [158, 350],
  [56, 350], [136, 246], [98, 246], [156, 150], [134, 150],
];
const FIR_LINKS = FIR_POINTS.map((_, i) => [i, (i + 1) % FIR_POINTS.length]);

const SHAPES = {
  hand: { points: HAND_POINTS, links: HAND_LINKS },
  door: { points: DOOR_POINTS, links: DOOR_LINKS },
  fir: { points: FIR_POINTS, links: FIR_LINKS },
};

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');

// звезда с четырьмя лучами
const STAR = '<svg class="star__shape" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false"><path d="M0-11C1-3 3-1 11 0 3 1 1 3 0 11-1 3-3 1-11 0-3-1-1-3 0-11Z"/></svg>';

const button = ({ name, where, label = 'bottom', narrow = false }, project, style = '') =>
  `<button type="button" class="star star--${label}${narrow ? ' star--narrow' : ''}" id="skill-${slug(name)}" aria-pressed="false" aria-controls="skill-note"` +
  ` data-where="${escape(where)}" data-project="${escape(project.name)}" data-href="${project.href}"${style}>` +
  `${STAR}<span class="star__name">${name}</span></button>`;

function constellation({ id, project, skills }) {
  const { points, links } = SHAPES[id];
  const taken = new Set(skills.map((s) => s.at));
  const lines = links
    .map(([a, b]) => `<line x1="${points[a][0]}" y1="${points[a][1]}" x2="${points[b][0]}" y2="${points[b][1]}" pathLength="1"/>`)
    .join('');
  const dots = points
    .map(([x, y], i) => (taken.has(i) ? '' : `<circle cx="${x}" cy="${y}" r="${(2.4 + ((i * 7) % 5) * 0.45).toFixed(1)}"/>`))
    .join('');
  const stars = skills
    .map((s) => {
      const [x, y] = points[s.at];
      return `<li>${button(s, project, ` style="left:${((x / BOX[0]) * 100).toFixed(2)}%;top:${((y / BOX[1]) * 100).toFixed(2)}%"`)}</li>`;
    })
    .join('');
  return (
    `<div class="constellation constellation--${id}" data-constellation="${escape(project.name)}">` +
    `<svg class="constellation__lines" viewBox="0 0 ${BOX.join(' ')}" aria-hidden="true" focusable="false"><g>${lines}</g>${dots}</svg>` +
    `<ul class="constellation__stars" aria-label="Skills used in ${project.name}">${stars}</ul></div>`
  );
}

export function constellations() {
  const small = SMALL_STARS.map(
    (s, i) => `<li class="lone lone--${i + 1}">${button({ ...s, label: 'bottom' }, s.project)}</li>`,
  ).join('');
  const [hand, door, fir] = CONSTELLATIONS.map(constellation);
  return `${hand}${door}${fir}<ul class="lone-stars" aria-label="More skills">${small}</ul>`;
}
