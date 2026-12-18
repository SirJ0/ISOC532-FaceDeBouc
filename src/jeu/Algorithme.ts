// L'« algorithme » de Face de bouc : il choisit le prochain post du fil.
// C'est ici que se joue la boucle d'enfermement, volontairement progressive :
//   - plus une jauge est haute, plus son thème est tiré souvent
//     (poids = base + facteur × jauge ^ exposant, cf. reglages.json) ;
//   - pour garder de la diversité, un thème déjà vu dans les 2 derniers posts
//     voit son poids réduit (× repetition à chaque fois) ;
//   - plus elle est haute, plus les posts tirés sont extrêmes, puis délirants
//     (absurdes ou hardcore) quand on approche du seuil de fin.
// Le joueur ne voit jamais ces calculs pendant la partie.

import { POSTS, REGLAGES, THEMES, type Intensite, type Post, type ThemeOuNeutre } from './donnees';
import type { Jauges } from './Jauges';
import { melanger, tirerPondere } from './outils';

export class Algorithme {
  /** Une « pioche » mélangée par couple thème/intensité, pour éviter les répétitions. */
  private pioches = new Map<string, Post[]>();
  /** Thèmes des derniers posts tirés (pour la règle de diversité). */
  private historique: ThemeOuNeutre[] = [];

  constructor(private jauges: Jauges) {}

  /** Poids de chaque thème pour le prochain tirage. */
  poids(): Record<ThemeOuNeutre, number> {
    const { base, facteur, exposant, repetition } = REGLAGES.poidsTheme;
    const { base: baseNeutre, attenuation } = REGLAGES.poidsNeutre;
    const neutre = baseNeutre * (1 - attenuation * this.jauges.ratioMax());
    const p = { neutre } as Record<ThemeOuNeutre, number>;
    for (const t of THEMES) {
      p[t] = base + facteur * Math.pow(this.jauges.valeur(t), exposant);
      for (const vu of this.historique.slice(-2)) if (vu === t) p[t] *= repetition;
    }
    return p;
  }

  /**
   * Poids de chaque intensité selon r = jauge / seuil de fin (0..1).
   * Le niveau « délirant » n'apparaît qu'au-delà de 45 % et domine à la fin.
   */
  static poidsIntensite(r: number): Record<Intensite, number> {
    const delire = Math.max(0, r - 0.45);
    return {
      modere: (1 - r) * (1 - r),
      oriente: 2 * r * (1 - r) + 0.1,
      extreme: r * r,
      delirant: 4 * delire * delire,
    };
  }

  /** Tire le prochain post à pousser dans le fil. */
  prochainPost(): Post {
    const theme = tirerPondere(this.poids());
    this.historique = [...this.historique.slice(-1), theme];
    const intensite: Intensite =
      theme === 'neutre' ? 'modere' : tirerPondere(Algorithme.poidsIntensite(this.jauges.ratio(theme)));
    return this.piocher(theme, intensite);
  }

  private piocher(theme: ThemeOuNeutre, intensite: Intensite): Post {
    const cle = `${theme}/${intensite}`;
    let pioche = this.pioches.get(cle);
    if (!pioche || pioche.length === 0) {
      pioche = melanger(POSTS.filter((p) => p.theme === theme && p.intensite === intensite));
      this.pioches.set(cle, pioche);
    }
    return pioche.pop()!;
  }

  reinitialiser(): void {
    this.pioches.clear();
    this.historique = [];
  }
}
