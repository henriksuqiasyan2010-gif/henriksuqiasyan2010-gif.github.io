// Скриншоты Inview и фото Green Rebirth. Пока списки в content/photos.js
// пустые, на странице не появляется ничего.
import { PHOTOS } from '../content/photos.js';

export function setupPhotos() {
  for (const box of document.querySelectorAll('[data-photos]')) {
    const list = PHOTOS[box.dataset.photos] ?? [];
    box.hidden = list.length === 0;
    for (const { src, alt, width, height } of list) {
      const image = new Image(width, height);
      image.loading = 'lazy';
      image.decoding = 'async';
      image.alt = alt;
      image.src = src;
      box.append(image);
    }
  }
}
