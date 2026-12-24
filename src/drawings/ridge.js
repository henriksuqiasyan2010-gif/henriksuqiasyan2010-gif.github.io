// Горная гряда к блоку 301 AD: 11 вершин — 11 команд. Чем выше место, тем выше
// вершина; третья по высоте отмечена флагом.
// Место каждой вершины слева направо. Слева вершины невысокие: над ними
// на широком экране стоит надпись «301 AD».
const PLACES = [9, 6, 4, 8, 5, 10, 1, 7, 3, 11, 2];
const BASE = 372;
const heightOf = (place) => 336 - (place - 1) * 22 - (place > 3 ? 14 : 0);

export function ridge() {
  const peaks = PLACES.map((place, i) => {
    const x = 58 + i * 97;
    const h = heightOf(place);
    const w = h * 0.46 + 26;
    const top = BASE - h;
    const at = (dx, k) => `${(x + dx).toFixed(1)} ${(top + h * k).toFixed(1)}`;
    // снежная шапка с неровным краем; правая половина в тени
    const cap = 0.36; // нижний край шапки, доля высоты
    const slope = cap / 1.12; // половина ширины горы на этой высоте
    const light = `M${at(0, 0)}L${at(-w * slope, cap)}L${at(-w * 0.24, 0.31)}L${at(-w * 0.17, 0.42)}L${at(-w * 0.08, 0.32)}L${at(w * 0.03, 0.44)}Z`;
    const dark = `M${at(0, 0)}L${at(w * slope, cap)}L${at(w * 0.27, 0.32)}L${at(w * 0.2, 0.41)}L${at(w * 0.12, 0.31)}L${at(w * 0.03, 0.44)}Z`;
    const flag =
      place === 3
        ? `<g class="peak__flag"><path d="M${x} ${top + 6}V${top - 74}" class="peak__pole"/>` +
          `<path class="peak__cloth" d="M${x + 1} ${top - 74}h86l-17 21 17 21H${x + 1}Z"/>` +
          `<text x="${x + 12}" y="${top - 43}">3rd</text></g>`
        : '';
    return {
      place,
      svg:
        `<g class="peak${place === 3 ? ' peak--third' : ''}">${flag}` +
        `<path class="peak__body" d="M${at(0, 0)}L${at(w, 1.12)}L${at(-w, 1.12)}Z"/>` +
        `<path class="peak__side" d="M${at(0, 0)}L${at(w, 1.12)}L${at(w * 0.12, 1.12)}L${at(-w * 0.05, 0.62)}Z"/>` +
        `<path class="peak__snow" d="${light}"/><path class="peak__shade" d="${dark}"/></g>`,
    };
  });
  // высокие вершины стоят дальше, поэтому рисуются первыми
  peaks.sort((a, b) => a.place - b.place);
  return `<svg class="ridge" viewBox="0 0 1104 372" role="img" aria-label="Eleven mountain peaks, a flag on the third highest"><defs><linearGradient id="ridge-body" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="372"><stop offset="0" stop-color="#7a4ac4"/><stop offset=".55" stop-color="#a47be0"/><stop offset="1" stop-color="#f3ecff"/></linearGradient>` +
    `<linearGradient id="ridge-side" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="372"><stop offset="0" stop-color="#5a2ea6"/><stop offset=".55" stop-color="#8c60d2"/><stop offset="1" stop-color="#f3ecff"/></linearGradient></defs>${peaks.map((p) => p.svg).join('')}</svg>`;
}
