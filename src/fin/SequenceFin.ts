// Séquence de fin, déclenchée quand une jauge atteint le seuil de fin (50 par défaut).
// Principe : depuis le début, le jeu se passe sur un téléphone ; la fin le révèle.
//   1. La perte de contrôle (≈ 10 s) : commandes coupées, personnage incontrôlable,
//      fil qui s'emballe, image qui tremble et sature, son distordu, et des fissures
//      qui gagnent toute la page (carte, jauges, téléphone).
//   2. Le recul (≈ 5 s) : toute l'image recule en tournant et devient l'écran d'un
//      téléphone tenu en portrait par une main.
//   3. L'extinction : l'écran devient noir d'un coup.
//   4. Le zoom (≈ 2 s) vers l'écran noir ; le téléphone tremble de plus en plus.
//   5. Les statistiques : le téléphone disparaît, l'épilogue s'affiche (jusqu'à « Et toi… »).
//
// Tout est fait en CSS (Web Animations API) : on anime #ecran-jeu (canvas + jauges
// + téléphone du jeu + fissures), puis #final pour le zoom.

import { INFOS_THEMES, REGLAGES, type Theme } from '../jeu/donnees';
import { partie } from '../jeu/Partie';
import type { SceneMonde } from '../scenes/SceneMonde';
import type { Telephone } from '../ui/Telephone';
import type { Epilogue } from '../ui/Epilogue';
import { Fissures } from './Fissures';

const DUREES = { perte: 10_000, recul: 5_000, tenue: 900, noir: 700, zoom: 1_800 };
/** Épaisseur du cadre du téléphone final, en px. */
const CADRE = 12;

const attendre = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Appelle chaque image f(k) avec k de 0 à 1 pendant `duree` ms. */
function animer(duree: number, f: (k: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const debut = performance.now();
    const pas = (maintenant: number) => {
      const k = Math.min(1, (maintenant - debut) / duree);
      f(k);
      if (k < 1) requestAnimationFrame(pas);
      else resolve();
    };
    requestAnimationFrame(pas);
  });
}

export class SequenceFin {
  private animations: Animation[] = [];
  private enCours = false;
  private fissures = new Fissures();

  constructor(
    private obtenirScene: () => SceneMonde,
    private telephone: Telephone,
    private epilogue: Epilogue,
    /** Bloque (ou débloque) le recalcul de taille de Phaser pendant la fin. */
    private figerEchelle: (fige: boolean) => void,
  ) {}

  async lancer(theme: Theme): Promise<void> {
    if (this.enCours) return;
    this.enCours = true;
    partie.changerEtat('fin');
    partie.stats.terminer(theme);

    const violence = INFOS_THEMES[theme].violence;
    const scene = this.obtenirScene();
    const ecranJeu = document.getElementById('ecran-jeu')!;
    const canvas = document.querySelector('#hote-canvas canvas') as HTMLCanvasElement | null;
    document.body.classList.add('en-fin');
    // Phaser mesure son conteneur avec getBoundingClientRect(), qui tient compte des
    // transformations CSS : sans ce blocage, le canvas rétrécirait deux fois pendant le dézoom.
    this.figerEchelle(true);

    /* ---- 1. La perte de contrôle ---- */
    scene.perteControle(theme, violence);
    this.telephone.modePanique(theme);
    this.fissures.creer(ecranJeu, violence);
    const satDepart = 1 - REGLAGES.apparence.desaturationMax * partie.jauges.ratioMax();
    const satFin = 1.8 + 1.4 * violence;
    await animer(DUREES.perte, (k) => {
      const sat = satDepart + (satFin - satDepart) * k;
      if (canvas) {
        const teinte = (Math.random() - 0.5) * 24 * k * violence;
        canvas.style.filter = `saturate(${sat.toFixed(2)}) contrast(${(1 + 0.3 * k * violence).toFixed(2)}) hue-rotate(${teinte.toFixed(1)}deg)`;
      }
      // Toute l'image tremble, téléphone compris
      const a = 7 * k * violence;
      ecranJeu.style.translate = `${((Math.random() - 0.5) * a).toFixed(1)}px ${((Math.random() - 0.5) * a).toFixed(1)}px`;
      partie.son.panique(k, violence);
      this.fissures.maj(k, violence);
    });

    /* ---- 2. Le recul : l'écran du jeu devient celui d'un téléphone tenu en portrait ---- */
    scene.figer();
    this.telephone.ralentir();
    partie.son.coupure();
    ecranJeu.style.translate = '';

    const W = window.innerWidth;
    const H = window.innerHeight;
    // Sur un écran large, l'image pivote d'un quart de tour pour remplir l'écran portrait
    const pivote = W >= H;
    const rotation = pivote ? -90 : 0;
    const largeurImage = pivote ? H : W; // dimensions de l'image une fois tournée
    const hauteurImage = pivote ? W : H;
    const ratio = Math.min(0.62, Math.max(0.46, largeurImage / hauteurImage));
    let hauteurEcran = 0.7 * H;
    let largeurEcran = ratio * hauteurEcran;
    if (largeurEcran > 0.62 * W) {
      largeurEcran = 0.62 * W;
      hauteurEcran = largeurEcran / ratio;
    }
    // L'image entre entièrement dans l'écran (fines bandes noires si les formats diffèrent)
    const k = Math.min(largeurEcran / largeurImage, hauteurEcran / hauteurImage);
    const decalageY = -0.03 * H; // le téléphone est un peu au-dessus du centre

    const sceneEl = document.getElementById('scene')!;
    const final = document.getElementById('final')!;
    const finalTel = document.getElementById('final-tel')!;
    const corps = document.getElementById('final-corps')!;
    finalTel.style.width = `${largeurEcran + 2 * CADRE}px`;
    finalTel.style.height = `${hauteurEcran + 2 * CADRE}px`;
    finalTel.style.translate = `0 ${decalageY}px`;
    corps.style.setProperty('--largeur-tel', `${largeurEcran + 2 * CADRE}px`);
    final.classList.add('visible');
    // (fill 'backwards' : chaque élément reste caché pendant son délai, puis garde son style normal)

    // Même liste de fonctions dans chaque étape, pour une interpolation propre
    const t = (ty: number, rx: number, ry: number, rz: number, s: number) =>
      `perspective(1600px) translate(0px, ${ty}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})`;
    // Angles intermédiaires : on tourne, on dépasse un peu, on se pose
    const [r1, r2] = pivote ? [-38, -96] : [-24, 6];
    const rayon = `${Math.round(34 / k)}px`; // coins arrondis de l'écran du téléphone
    const D = DUREES.recul;
    this.animations.push(
      ecranJeu.animate(
        [
          { transform: t(0, 0, 0, 0, 1), borderRadius: '0px', offset: 0 },
          { transform: t(0.02 * H, 14, -12, r1, 0.62), borderRadius: '14px', offset: 0.38, easing: 'cubic-bezier(.45,0,.3,1)' },
          { transform: t(decalageY, 0, 0, r2, k * 1.04), borderRadius: rayon, offset: 0.78 },
          { transform: t(decalageY, 0, 0, rotation, k), borderRadius: rayon, offset: 1 },
        ],
        { duration: D, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' },
      ),
      // Le cadre du téléphone apparaît autour de l'image
      finalTel.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 0.35 * D,
        delay: 0.65 * D,
        easing: 'ease-out',
        fill: 'backwards',
      }),
      // La main entre par le bas à droite et attrape le téléphone
      ...[...corps.querySelectorAll('.main')].map((m) =>
        m.animate([{ transform: 'translate(45%, 55%) rotate(18deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
          duration: 0.35 * D,
          delay: 0.65 * D,
          easing: 'cubic-bezier(.2,.8,.3,1.1)',
          fill: 'backwards',
        }),
      ),
      final.querySelector('.final-lueur')!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 0.5 * D, delay: 0.5 * D, fill: 'backwards' }),
    );
    await attendre(D + DUREES.tenue);

    /* ---- 3. L'extinction : l'écran devient noir d'un coup ---- */
    final.classList.add('eteint');
    partie.son.extinction();
    // L'image du jeu est cachée derrière l'écran noir : on met Phaser en veille, puis on la masque
    // (opacity et non visibility : le téléphone du jeu, ouvert, force sa propre visibilité)
    scene.game.pause();
    sceneEl.style.opacity = '0';
    await attendre(DUREES.noir);

    /* ---- 4. Le zoom vers les statistiques : le téléphone tremble de plus en plus ---- */
    // Facteur pour que l'écran noir recouvre toute la fenêtre, avec de la marge pour les secousses
    const S = Math.max(W / largeurEcran, H / hauteurEcran) * 1.15;
    final.style.transformOrigin = `${W / 2}px ${H / 2 + decalageY}px`;
    this.animations.push(
      final.animate([{ transform: 'scale(1)' }, { transform: `scale(${S})` }], {
        duration: DUREES.zoom,
        easing: 'cubic-bezier(.55,0,.9,.3)',
        fill: 'forwards',
      }),
    );
    partie.son.zoom(DUREES.zoom / 1000);
    const u = Math.min(W, H) / 860;
    await animer(DUREES.zoom, (q) => {
      // Propriétés translate/rotate : elles s'ajoutent au zoom sans le gêner
      const a = (1 + 20 * q * q) * u;
      final.style.translate = `${((Math.random() - 0.5) * 2 * a).toFixed(1)}px ${((Math.random() - 0.5) * 2 * a).toFixed(1)}px`;
      final.style.rotate = `${((Math.random() - 0.5) * (0.4 + 5 * q * q)).toFixed(2)}deg`;
    });

    /* ---- 5. Les statistiques : le téléphone disparaît, l'épilogue s'affiche ---- */
    document.body.classList.add('noir');
    final.style.translate = '';
    final.style.rotate = '';
    this.epilogue.afficher(true);
  }

  /** Remet l'affichage dans son état de jeu (pour « Rejouer »). */
  reinitialiser(): void {
    const jeu = this.obtenirScene().game;
    if (jeu.isPaused) jeu.resume();
    this.animations.forEach((a) => a.cancel());
    this.animations = [];
    this.enCours = false;
    const ecranJeu = document.getElementById('ecran-jeu')!;
    ecranJeu.style.translate = '';
    const canvas = document.querySelector('#hote-canvas canvas') as HTMLCanvasElement | null;
    if (canvas) canvas.style.filter = 'saturate(1)';
    this.figerEchelle(false);
    this.fissures.retirer();
    const final = document.getElementById('final')!;
    final.classList.remove('visible', 'eteint');
    final.style.transformOrigin = '';
    final.style.translate = '';
    final.style.rotate = '';
    document.getElementById('scene')!.style.opacity = '';
    document.getElementById('final-tel')!.style.translate = '';
    document.body.classList.remove('en-fin', 'noir');
  }
}
