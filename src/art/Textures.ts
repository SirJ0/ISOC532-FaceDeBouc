// Enregistre les dessins de Papier.ts comme textures Phaser.
// Les textures du joueur sont créées à la demande (une par stade et par thème).

import Phaser from 'phaser';
import {
  dessinerArbre,
  dessinerBanc,
  dessinerLampadaire,
  dessinerOmbreSol,
  dessinerPastille,
  dessinerPersonnage,
  dessinerTableParasol,
  type SpecPersonnage,
} from './Papier';
import { COULEUR_JOUEUR, EXPERTS, INFOS_THEMES, type Coiffure, type Theme } from '../jeu/donnees';
import { melangerCouleurs, nuancer } from '../jeu/outils';

/** Tenues des passants : couleurs volontairement douces, « kraft ». */
const PALETTE_PNJ = {
  peaux: ['#F1C9A5', '#E0A982', '#C68863', '#9C6644', '#7A4B2E', '#F5D6BA', '#D9A07B'],
  cheveux: ['#2B1E16', '#5A3A22', '#8C5A2E', '#C9A15B', '#D9D2C5', '#1B1B1B', '#7A2E1F'],
  hauts: ['#C9B79C', '#A7B8C9', '#D8A7A0', '#B7C9A7', '#D9C27E', '#9FB3A6', '#C4A4C9', '#B0A79A', '#E0B8A0'],
  pantalons: ['#5D6475', '#7A6A58', '#4A5A6A', '#6E5F72', '#556B5D'],
  coiffures: ['court', 'long', 'chignon', 'casquette', 'chauve', 'boucles'] as Coiffure[],
};

export const NB_PNJ = 16;

function ajouter(scene: Phaser.Scene, cle: string, canvas: HTMLCanvasElement): void {
  if (!scene.textures.exists(cle)) scene.textures.addCanvas(cle, canvas);
}

/** Génère une fois pour toutes les textures du décor, des passants et des experts. */
export function genererTextures(scene: Phaser.Scene): void {
  ajouter(scene, 'ombre-sol', dessinerOmbreSol());
  ajouter(scene, 'arbre-0', dessinerArbre(0));
  ajouter(scene, 'arbre-1', dessinerArbre(1));
  ajouter(scene, 'banc', dessinerBanc());
  ajouter(scene, 'lampadaire', dessinerLampadaire());
  ajouter(scene, 'parasol-0', dessinerTableParasol('#E07A5F'));
  ajouter(scene, 'parasol-1', dessinerTableParasol('#3D8EB9'));

  const p = PALETTE_PNJ;
  for (let i = 0; i < NB_PNJ; i++) {
    const spec: SpecPersonnage = {
      peau: p.peaux[i % p.peaux.length],
      cheveux: p.cheveux[(i * 3) % p.cheveux.length],
      coiffure: p.coiffures[(i * 5) % p.coiffures.length],
      haut: p.hauts[(i * 2) % p.hauts.length],
      pantalon: p.pantalons[i % p.pantalons.length],
      expression: i % 4 === 3 ? 1 : 0,
      posture: 0,
      // Quelques passants ont aussi le nez sur leur téléphone
      telephone: i % 5 === 2,
    };
    if (spec.telephone) spec.posture = 2;
    ajouter(scene, `pnj-${i}`, dessinerPersonnage(spec));
  }

  for (const e of EXPERTS) {
    ajouter(
      scene,
      `expert-${e.id}`,
      dessinerPersonnage({
        peau: e.peau,
        cheveux: e.cheveux,
        coiffure: e.coiffure,
        haut: e.tenue,
        pantalon: e.pantalon,
        expression: 0,
        posture: 0,
        accessoire: e.accessoire,
      }),
    );
    ajouter(scene, `pastille-${e.id}`, dessinerPastille(INFOS_THEMES[e.jauge].couleur, e.accessoire));
  }
}

/** Couleur du sweat du joueur selon son stade d'enfermement et la jauge dominante. */
export function couleurJoueur(stade: number, theme: Theme | null): string {
  if (!theme || stade === 0) return COULEUR_JOUEUR;
  const t = [0, 0.4, 0.7, 0.95][stade];
  return melangerCouleurs(COULEUR_JOUEUR, INFOS_THEMES[theme].couleur, t);
}

/** Renvoie (et crée si besoin) la texture du joueur pour un stade et un thème. */
export function textureJoueur(scene: Phaser.Scene, stade: number, theme: Theme | null, colere = false): string {
  const cle = `joueur-${stade}-${theme ?? 'neutre'}${colere ? '-colere' : ''}`;
  if (!scene.textures.exists(cle)) {
    scene.textures.addCanvas(
      cle,
      dessinerPersonnage({
        peau: '#F0C29C',
        cheveux: '#3B2416',
        coiffure: 'court',
        haut: couleurJoueur(stade, theme),
        contour: nuancer(couleurJoueur(stade, theme), 0.15),
        pantalon: '#34495E',
        expression: colere ? 3 : stade,
        posture: stade,
        telephone: true,
        joueur: true,
      }),
    );
  }
  return cle;
}
