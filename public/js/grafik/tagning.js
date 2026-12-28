/* En tagning beskriver var kameran står i förhållande till figuren. Kameran själv sköts i kamera.js.
   ang: 0 = bakom figuren, −π = rakt framför, π/2 = från sidan med färden åt höger. rad = avstånd, h = höjd, look = punkten kameran tittar på.
   shift = flyttar kameran i sidled, fov = vidare bild, roll = lutar horisonten, near = närmare än så ritas inget, soft = sekunder innan kameran är framme,
   follow = hur mycket den följer med i filbyten, lift = hur mycket den följer med uppåt, stay = 0 gör att den inte backar på smala skärmar. */
import { Vector3 } from '../../vendor/three/three.module.js';

export const shot = (ang, rad, h, look = [0, 1.15, 0], more) => ({ ang, rad, h, look: new Vector3(...look), shift: 0, fov: 0, roll: 0, near: 0.1, soft: 0.3, ...more });
