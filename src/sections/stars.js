// Созвездия навыков: нажатие на звезду зажигает её и показывает записку,
// где этот навык применялся. Повторное нажатие гасит звезду.
export function setupStars() {
  const sky = document.querySelector('[data-sky]');
  const note = document.querySelector('[data-note]');
  const name = note.querySelector('[data-note-name]');
  const where = note.querySelector('[data-note-where]');
  const link = note.querySelector('[data-note-link]');
  let lit = null;

  const light = (star, on) => {
    star.setAttribute('aria-pressed', String(on));
    // мини-звезда зажигает созвездие проекта, где пригодился навык
    sky.querySelector(`[data-constellation="${star.dataset.project}"]`)?.classList.toggle('is-lit', on);
  };

  sky.addEventListener('click', (event) => {
    const star = event.target.closest('.star');
    if (!star) return;
    if (lit) light(lit, false);
    lit = star === lit ? null : star;
    note.hidden = !lit;
    if (!lit) return;
    light(lit, true);
    name.textContent = lit.querySelector('.star__name').textContent;
    where.textContent = lit.dataset.where;
    link.textContent = `See ${lit.dataset.project}`;
    link.href = lit.dataset.href;
  });
}
