// Modèle des quatre jauges d'influence (de 0 à SEUIL_FIN, 50 par défaut).
// Toute modification passe par ajouter(), qui prévient les abonnés.

import { SEUIL_FIN, THEMES, type Theme } from './donnees';
import { borner, Emetteur } from './outils';

type EvenementsJauges = {
  /** Une jauge a changé : thème, nouvelle valeur, variation réellement appliquée. */
  change: [Theme, number, number];
  /** Une jauge vient d'atteindre le seuil de fin : la partie se termine. */
  pleine: [Theme];
};

export class Jauges extends Emetteur<EvenementsJauges> {
  private valeurs: Record<Theme, number> = { politique: 0, religion: 0, sciences: 0, complotisme: 0 };
  private terminee = false;

  valeur(theme: Theme): number {
    return this.valeurs[theme];
  }

  toutes(): Readonly<Record<Theme, number>> {
    return this.valeurs;
  }

  /** Ajoute (ou retire, si delta < 0) des points à une jauge. */
  ajouter(theme: Theme, delta: number): void {
    if (this.terminee || delta === 0) return;
    const avant = this.valeurs[theme];
    const apres = borner(avant + delta, 0, SEUIL_FIN);
    if (apres === avant) return;
    this.valeurs[theme] = apres;
    this.emettre('change', theme, apres, apres - avant);
    if (apres >= SEUIL_FIN) {
      this.terminee = true;
      this.emettre('pleine', theme);
    }
  }

  /** Part du seuil de fin atteinte par une jauge (0..1). */
  ratio(theme: Theme): number {
    return this.valeurs[theme] / SEUIL_FIN;
  }

  /** Part du seuil de fin atteinte par la jauge la plus haute (0..1). */
  ratioMax(): number {
    return this.max() / SEUIL_FIN;
  }

  /** Valeur de la jauge la plus haute. */
  max(): number {
    return Math.max(...THEMES.map((t) => this.valeurs[t]));
  }

  /** Thème de la jauge la plus haute. */
  dominante(): Theme {
    return THEMES.reduce((a, b) => (this.valeurs[b] > this.valeurs[a] ? b : a));
  }

  reinitialiser(): void {
    this.terminee = false;
    for (const t of THEMES) {
      this.valeurs[t] = 0;
      this.emettre('change', t, 0, 0);
    }
  }
}
