// État global d'une partie : jauges, algorithme, statistiques, son.
// Les modules (scène Phaser, téléphone, HUD, fin) communiquent par ses événements.

import { Algorithme } from './Algorithme';
import { Jauges } from './Jauges';
import { Statistiques } from './Statistiques';
import { Son } from '../audio/Son';
import { REGLAGES, SEUIL_FIN, type Theme } from './donnees';
import { Emetteur } from './outils';

export type Etat = 'titre' | 'jeu' | 'pause' | 'fin';

type EvenementsPartie = {
  etat: [Etat];
  /** Battement envoyé par la scène à chaque image (dt en secondes). */
  tick: [number];
  /** Le stade d'apparence du joueur (0..3) ou la jauge dominante a changé. */
  apparence: [number, Theme | null];
  /** Clic sur Camille (ou touche T) : sortir ou ranger le téléphone. */
  basculerTelephone: [];
  /** Le téléphone vient d'être ouvert (true) ou rangé (false). */
  telephone: [boolean];
  /** Nombre de notifications en attente pendant que le téléphone est rangé. */
  notifications: [number];
};

class Partie extends Emetteur<EvenementsPartie> {
  readonly jauges = new Jauges();
  readonly algorithme = new Algorithme(this.jauges);
  readonly stats = new Statistiques();
  readonly son = new Son();
  etat: Etat = 'titre';
  private stadeCourant = 0;
  private themeCourant: Theme | null = null;

  constructor() {
    super();
    this.jauges.on('change', () => this.verifierApparence());
  }

  changerEtat(etat: Etat): void {
    if (etat === this.etat) return;
    this.etat = etat;
    this.emettre('etat', etat);
  }

  /** Stade d'apparence (0 à 3) selon la jauge la plus haute et les seuils réglés. */
  stade(): number {
    const max = this.jauges.max();
    return REGLAGES.apparence.seuils.filter((s) => max >= s * SEUIL_FIN).length;
  }

  private verifierApparence(): void {
    const stade = this.stade();
    const theme = this.jauges.max() > 0 ? this.jauges.dominante() : null;
    if (stade !== this.stadeCourant || (stade > 0 && theme !== this.themeCourant)) {
      this.stadeCourant = stade;
      this.themeCourant = theme;
      this.emettre('apparence', stade, theme);
    }
  }

  reinitialiser(): void {
    this.jauges.reinitialiser();
    this.algorithme.reinitialiser();
    this.stats.demarrer();
    this.son.reinitialiser();
    this.stadeCourant = 0;
    this.themeCourant = null;
    this.emettre('apparence', 0, null);
  }
}

/** Instance unique partagée par tous les modules. */
export const partie = new Partie();
