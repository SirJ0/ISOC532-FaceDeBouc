// Historique de la partie, utilisé pour le premier écran de l'épilogue
// (« ce que l'algorithme a fait de ton fil »).

import type { Intensite, Theme, ThemeOuNeutre } from './donnees';

export type Action = 'like' | 'partage' | 'passe' | 'auto';

interface Affichage {
  /** Secondes écoulées depuis le début de la partie. */
  t: number;
  theme: ThemeOuNeutre;
  intensite: Intensite;
  action?: Action;
}

export class Statistiques {
  debut = 0;
  fin = 0;
  affichages: Affichage[] = [];
  expertsConsultes = 0;
  reactionsRecues = 0;
  dominanteFinale: Theme | null = null;

  demarrer(): void {
    this.debut = performance.now();
    this.fin = 0;
    this.affichages = [];
    this.expertsConsultes = 0;
    this.reactionsRecues = 0;
    this.dominanteFinale = null;
  }

  /** Temps de jeu écoulé, en secondes. */
  ecoule(): number {
    return ((this.fin || performance.now()) - this.debut) / 1000;
  }

  noterAffichage(theme: ThemeOuNeutre, intensite: Intensite): void {
    this.affichages.push({ t: this.ecoule(), theme, intensite });
  }

  noterAction(action: Action): void {
    const dernier = this.affichages[this.affichages.length - 1];
    if (dernier && !dernier.action) dernier.action = action;
  }

  terminer(dominante: Theme): void {
    this.fin = performance.now();
    this.dominanteFinale = dominante;
  }

  compter(action: Action): number {
    return this.affichages.filter((a) => a.action === action).length;
  }

  /**
   * Découpe la partie en tranches de temps égales et renvoie, pour chacune,
   * la part (0..1) de chaque thème parmi les posts affichés.
   */
  composition(nbTranches: number): { debut: number; fin: number; parts: Record<ThemeOuNeutre, number> }[] {
    const duree = Math.max(1, this.ecoule());
    const largeur = duree / nbTranches;
    const tranches = [];
    for (let i = 0; i < nbTranches; i++) {
      const dans = this.affichages.filter((a) => a.t >= i * largeur && a.t < (i + 1) * largeur);
      const parts = { neutre: 0, politique: 0, religion: 0, sciences: 0, complotisme: 0 } as Record<ThemeOuNeutre, number>;
      for (const a of dans) parts[a.theme] += 1 / dans.length;
      tranches.push({ debut: i * largeur, fin: (i + 1) * largeur, parts });
    }
    return tranches;
  }

  /** Part (0..1) de posts neutres parmi les n premiers ou n derniers affichés. */
  partNeutre(ou: 'debut' | 'fin', n = 12): number {
    const liste = ou === 'debut' ? this.affichages.slice(0, n) : this.affichages.slice(-n);
    if (liste.length === 0) return 0;
    return liste.filter((a) => a.theme === 'neutre').length / liste.length;
  }
}
