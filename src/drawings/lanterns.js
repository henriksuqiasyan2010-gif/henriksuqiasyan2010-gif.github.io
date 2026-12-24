// Четыре бумажных фонаря для раздела Volunteering. Все разной формы;
// светлая середина — свет, тёмные полосы — складки бумаги.
const CAP = '<path class="lantern__cap" d="M44 26h32a5 5 0 0 1 0 10H44a5 5 0 0 1 0-10Z"/>';
const foot = (y) => `<path class="lantern__cap" d="M46 ${y}h28a4 4 0 0 1 0 8H46a4 4 0 0 1 0-8Z"/><path class="lantern__tail" d="M60 ${y + 8}v26M52 ${y + 8}v17M68 ${y + 8}v17"/>`;

const SHAPES = {
  // круглый, с поперечными складками
  round:
    `<path class="lantern__paper" d="M60 34C98 34 112 62 112 86S98 138 60 138 8 110 8 86s14-52 52-52Z"/>` +
    `<path class="lantern__fold" d="M24 54q36 13 72 0M11 76q49 16 98 0M11 98q49 16 98 0M24 119q36 12 72 0"/>${CAP}${foot(136)}`,
  // гранёный ромб, как ромбы на контурах знака
  diamond:
    `<path class="lantern__paper" d="M60 32 108 88 60 146 12 88Z"/>` +
    `<path class="lantern__fold" d="M60 32 40 88l20 58 20-58ZM12 88h96"/>${CAP}${foot(142)}`,
  // высокий цилиндр
  tall:
    `<path class="lantern__paper" d="M34 36h52q12 0 12 12v92q0 12-12 12H34q-12 0-12-12V48q0-12 12-12Z"/>` +
    `<path class="lantern__fold" d="M22 58h76M22 80h76M22 108h76M22 130h76"/>${CAP}${foot(150)}`,
  // колокол с продольными складками
  bell:
    `<path class="lantern__paper" d="M48 34h24c16 14 38 44 38 92q0 10-10 10H20q-10 0-10-10c0-48 22-78 38-92Z"/>` +
    `<path class="lantern__fold" d="M52 34c-10 30-16 62-16 102M68 34c10 30 16 62 16 102M60 34v102"/>${CAP}${foot(134)}`,
};

// свет ярче в середине бумаги
const LIGHT = '<radialGradient id="lantern-light" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ede3ff"/><stop offset="1" stop-color="#b58de6"/></radialGradient>';

export function lantern(shape) {
  if (!SHAPES[shape]) throw new Error(`Нет фонаря «${shape}»`);
  return `<svg class="lantern" viewBox="0 0 120 192" aria-hidden="true" focusable="false">${shape === 'round' ? `<defs>${LIGHT}</defs>` : ''}${SHAPES[shape]}</svg>`;
}
