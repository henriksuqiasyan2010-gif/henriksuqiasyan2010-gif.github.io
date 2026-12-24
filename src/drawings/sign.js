// Плоская SVG-версия знака: пока грузится 3D и в меню. Значок вкладки лежит
// отдельным файлом public/favicon.svg. Контуры стоят там же, где края 3D-слоёв: каждый
// слой увеличен так, как его увеличила бы перспектива.
import { COLORS } from '../config.js';
import { BOUNDS_PX, PX, RADII, SEGMENTS_PX, sheetRadii } from '../flight/glyph.js';
import { SHEETS, sheetZ } from '../flight/layers-config.js';
import { CAMERA_START } from '../flight/path.js';

const n = (v) => Number(v.toFixed(2));

/** Ось знака одной строкой: ствол и ломаная ветка. */
const SIGN_PATH = (() => {
  const [trunk, branch, slope, arm] = SEGMENTS_PX;
  const at = (p) => p.map(n).join(' ');
  return `M${at(trunk[0])}L${at(trunk[1])}M${at(branch[0])}L${at(branch[1])}L${at(slope[1])}L${at(arm[1])}`;
})();

const SIGN_VIEWBOX = [BOUNDS_PX.x, BOUNDS_PX.y, BOUNDS_PX.width, BOUNDS_PX.height].map(n).join(' ');

export const signDefs = () =>
  `<svg width="0" height="0" class="defs" aria-hidden="true" focusable="false"><defs>` +
  `<path id="sign" d="${SIGN_PATH}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<linearGradient id="sign-sky" gradientUnits="userSpaceOnUse" x1="0" y1="205" x2="0" y2="824">` +
  `<stop offset="0" stop-color="${COLORS.violet}"/><stop offset=".62" stop-color="${COLORS.lilac}"/><stop offset="1" stop-color="${COLORS.snow}"/>` +
  `</linearGradient></defs></svg>`;

export function signPicture() {
  const radii = sheetRadii(SHEETS.count);
  const [cx, cy] = [512, 514];
  const layers = [];
  // от самого большого контура к самому маленькому: каждый закрывает середину
  for (let i = SHEETS.count - 1; i >= 1; i--) {
    const scale = CAMERA_START / (CAMERA_START - sheetZ(i));
    const fill = i % 2 === 1 ? '#0b080d' : '#262230';
    layers.push(
      `<use href="#sign" stroke="${fill}" stroke-width="${n(radii[i] * PX * 2)}" transform="translate(${cx} ${cy}) scale(${n(scale)}) translate(-${cx} -${cy})"/>`,
    );
  }
  return (
    `<svg class="sign-picture" viewBox="${SIGN_VIEWBOX}" aria-hidden="true" focusable="false">` +
    layers.join('') +
    `<use href="#sign" stroke="${COLORS.rim}" stroke-width="${n(RADII.rim * PX * 2)}"/>` +
    `<use href="#sign" stroke="url(#sign-sky)" stroke-width="${n(RADII.window * PX * 2)}"/></svg>`
  );
}
