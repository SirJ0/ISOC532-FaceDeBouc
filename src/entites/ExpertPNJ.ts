// PNJ expert : reconnaissable à son accessoire et à la pastille colorée
// au-dessus de sa tête. Parler avec lui fait baisser « sa » jauge.

import Phaser from 'phaser';
import { PNJ, type Zone } from './PNJ';
import { PERSO } from '../art/Papier';
import { REGLAGES, SEUIL_FIN, type Expert } from '../jeu/donnees';
import { auHasard } from '../jeu/outils';

export class ExpertPNJ extends PNJ {
  private pastille: Phaser.GameObjects.Image;
  /** Secondes restantes avant de pouvoir lui reparler. */
  recharge = 0;
  enConversation = 0;
  private dernieresRepliques: string[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly infos: Expert,
    zone: Zone,
  ) {
    super(scene, x, y, `expert-${infos.id}`, zone);
    this.vitesseMarche = 28 + Math.random() * 10;
    this.pastille = scene.add.image(0, -PERSO.piedY - 22, `pastille-${infos.id}`).setScale(0.85);
    this.conteneur.add(this.pastille);
    scene.tweens.add({ targets: this.pastille, y: this.pastille.y - 6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  override penser(dt: number): void {
    this.recharge = Math.max(0, this.recharge - dt);
    this.pastille.setAlpha(this.recharge > 0 ? 0.35 : 1);
    if (this.enConversation > 0) {
      this.enConversation -= dt;
      this.vx = 0;
      this.vy = 0;
      return;
    }
    super.penser(dt);
  }

  get disponible(): boolean {
    return this.recharge <= 0;
  }

  /**
   * Choisit une réplique selon le niveau de la jauge et calcule la baisse :
   * baisse = effetDeBase × (1 − jauge/seuilFin)²  (plus la jauge est haute, moins ça marche).
   */
  parler(jauge: number): { replique: string; baisse: number } {
    const r = jauge / SEUIL_FIN;
    const niveau = r < 0.35 ? 'faible' : r < 0.7 ? 'moyenne' : 'forte';
    const choix = this.infos.repliques[niveau].filter((r) => !this.dernieresRepliques.includes(r));
    const replique = auHasard(choix.length ? choix : this.infos.repliques[niveau]);
    this.dernieresRepliques = [...this.dernieresRepliques.slice(-2), replique];
    const { effetDeBase, recharge } = REGLAGES.experts;
    const baisse = effetDeBase * Math.pow(1 - r, 2);
    this.recharge = recharge;
    this.enConversation = 4.5;
    return { replique, baisse };
  }
}
