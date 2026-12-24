import { mountFlight } from './flight/mount.js';
import { setupMenu } from './page/menu.js';
import { setupTravel } from './page/travel.js';
import { setupContact } from './sections/contact.js';
import { setupDoor } from './sections/door.js';
import { setupHand } from './sections/hand.js';
import { setupPhotos } from './sections/photos.js';
import { setupPlanting } from './sections/planting.js';
import { setupStars } from './sections/stars.js';
import { setupVideo } from './sections/video.js';

setupPhotos(); // сначала то, что меняет высоту страницы
setupPlanting();
setupTravel(mountFlight());
setupMenu();
setupVideo();
setupHand();
setupDoor();
setupStars();
setupContact();
