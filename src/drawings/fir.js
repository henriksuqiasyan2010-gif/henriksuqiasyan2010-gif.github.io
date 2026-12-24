// Ёлка для раздела Green Rebirth: те же бумажные ярусы, что и в 3D-лесу.
// Возвращает <symbol>, на который потом ссылается каждая посаженная ёлка.
export const FIR_KINDS = 3;

function tiers(count, wobble) {
  const out = [];
  for (let k = count - 1; k >= 0; k--) {
    const t = (k + 1) / count;
    const top = k === 0 ? 0 : (k / count) * 212 - 26;
    const bottom = t * 212;
    const half = 14 + 56 * t ** 1.1;
    const tall = bottom - top;
    const w = (i) => 1 + Math.sin(i * 2.1 + wobble + k) * 0.05;
    const side = (s) => [
      [75 + s * half * 0.3 * w(1), bottom - tall * 0.62],
      [75 + s * half * 0.66 * w(2), bottom - tall * 0.27],
      [75 + s * half * w(3 + s), bottom + 2],
    ];
    const teeth = [0.8, 0.64, 0.46, 0.28, 0.1].map((x, i) => [x * half, bottom + (i % 2 === 0 ? -9 : 2)]);
    const points = [
      [75, top],
      ...side(1),
      ...teeth.map(([x, y]) => [75 + x, y]),
      ...teeth.reverse().map(([x, y]) => [75 - x, y]),
      ...side(-1).reverse(),
    ];
    const d = `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
    out.push(`<path fill="url(#fir-paper)" d="${d}"/>`);
  }
  return out.join('');
}

export function firSymbols() {
  const symbols = Array.from({ length: FIR_KINDS }, (_, i) => {
    const count = [4, 3, 5][i];
    return `<symbol id="fir-${i}" viewBox="0 -4 150 236"><path d="M69 196h12v36H69z" fill="#241046"/>${tiers(count, i * 1.7)}</symbol>`;
  });
  return (
    `<svg width="0" height="0" class="defs" aria-hidden="true" focusable="false"><defs>` +
    `<linearGradient id="fir-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26104f"/><stop offset="1" stop-color="#5a30a8"/></linearGradient>` +
    `${symbols.join('')}</defs></svg>`
  );
}
