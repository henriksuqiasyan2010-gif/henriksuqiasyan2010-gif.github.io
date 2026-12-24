// Видео SLT: идёт по кругу без звука, пока его видно. Кнопкой его можно
// остановить; при уменьшении движения оно само не запускается.
export function setupVideo() {
  const video = document.querySelector('[data-video]');
  const button = document.querySelector('[data-video-button]');
  const label = document.querySelector('[data-video-label]');
  let allowed = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;

  const sync = () => {
    if (allowed && visible) video.play().catch(() => {}); // телефон в режиме экономии может запретить автозапуск
    else video.pause();
  };
  const show = () => {
    button.classList.toggle('is-paused', video.paused);
    label.textContent = video.paused ? 'Play the video' : 'Pause the video';
  };

  button.hidden = false;
  button.addEventListener('click', () => {
    allowed = video.paused;
    sync();
  });
  for (const type of ['play', 'pause']) video.addEventListener(type, show);
  new IntersectionObserver(
    (entries) => {
      visible = entries.at(-1).isIntersecting; // записей бывает несколько, верна последняя
      sync();
    },
    { rootMargin: '15% 0px' },
  ).observe(video);
  show();
}
