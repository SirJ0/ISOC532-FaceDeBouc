// Main droite en papier découpé qui tient un téléphone.
// Deux calques SVG partagent le même repère (375 × 420) :
//   - « arrière » (paume, poignet, manche), dessiné DERRIÈRE le téléphone ;
//   - « avant » (pouce, bouts des doigts), dessiné DEVANT.
// Dans ce repère, le téléphone occupe x ∈ [37,5 ; 337,5] et son bas est à y = 240.
// Le CSS (.main) cale ce repère sur la largeur du téléphone (variable --largeur-tel),
// si bien que la même main sert pour le téléphone du jeu et pour celui de la fin.

const PEAU = '#F0C29C';
const PEAU_OMBRE = '#D9A37C';
const BORD = 'stroke="#fff" stroke-width="6" stroke-linejoin="round"';

const ARRIERE = `
  <path d="M196 352C236 318 300 318 346 338L440 382V480H160Z" fill="var(--manche, #34C38F)" ${BORD}/>
  <path d="M200 350C238 322 298 322 344 340" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="11" stroke-linecap="round"/>
  <path d="M60 205C52 160 90 138 130 140L300 150C352 156 368 200 358 250C350 296 322 330 282 344C252 354 222 354 198 350C142 336 102 300 82 262C72 242 64 225 60 205Z" fill="${PEAU}" ${BORD}/>
  <path d="M250 300C275 305 305 296 325 282" fill="none" stroke="${PEAU_OMBRE}" stroke-width="3" stroke-linecap="round"/>`;

const DOIGTS = [118, 151, 184, 216]
  .map(
    (y, i) =>
      `<rect x="${16 + (i === 3 ? 4 : 0)}" y="${y - 13}" width="${36 - (i === 3 ? 4 : 0)}" height="26" rx="13" fill="${PEAU}" ${BORD}/>` +
      `<path d="M${22 + (i === 3 ? 4 : 0)} ${y - 4}h8" stroke="${PEAU_OMBRE}" stroke-width="2.4" stroke-linecap="round"/>`,
  )
  .join('');

const AVANT = `
  ${DOIGTS}
  <path d="M364 270C370 238 354 206 328 190C313 180 296 186 296 200C296 212 306 221 314 231C324 245 328 259 330 278Z" fill="${PEAU}" ${BORD}/>
  <ellipse cx="306" cy="197" rx="9" ry="7" transform="rotate(-35 306 197)" fill="#F8DCC8" stroke="${PEAU_OMBRE}" stroke-width="1.5"/>
  <path d="M332 262C340 256 350 256 358 262" fill="none" stroke="${PEAU_OMBRE}" stroke-width="2.6" stroke-linecap="round"/>`;

function svg(classe: string, contenu: string): string {
  return `<svg class="main ${classe}" viewBox="0 0 375 420" aria-hidden="true">${contenu}</svg>`;
}

let compteur = 0;

/** Ajoute la main autour d'un conteneur de téléphone (qui doit contenir un .coque). */
export function ajouterMain(conteneur: HTMLElement): void {
  // La paume est découpée là où se trouve le téléphone : elle ne se voit jamais
  // à travers un écran transparent (téléphone de la fin).
  const id = `main-decoupe-${++compteur}`;
  const decoupe = `<defs><clipPath id="${id}"><path clip-rule="evenodd" d="M-200 -400H600V700H-200ZM37.5 -400V240H337.5V-400Z"/></clipPath></defs>`;
  conteneur.insertAdjacentHTML('afterbegin', svg('main-arriere', `${decoupe}<g clip-path="url(#${id})">${ARRIERE}</g>`));
  conteneur.insertAdjacentHTML('beforeend', svg('main-avant', AVANT));
}
