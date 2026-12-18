// Bulles de dialogue et étiquettes en papier, affichées dans le monde.

import Phaser from 'phaser';

export const POLICE = '"Fredoka", "Trebuchet MS", sans-serif';

/** Bulle de dialogue qui suit un personnage puis disparaît. */
export class Bulle {
  readonly conteneur: Phaser.GameObjects.Container;
  private fini = false;

  constructor(
    private scene: Phaser.Scene,
    private suivre: { x: number; y: number },
    texte: string,
    duree: number,
    options: { hauteur?: number; couleurBord?: number; italique?: boolean } = {},
  ) {
    const largeurMax = 330;
    const t = scene.add.text(0, 0, texte, {
      fontFamily: POLICE,
      fontSize: '23px',
      fontStyle: options.italique ? 'italic' : 'normal',
      color: '#2a211b',
      wordWrap: { width: largeurMax, useAdvancedWrap: true },
      lineSpacing: 2,
    });
    t.setOrigin(0.5, 1);
    const l = t.width + 34;
    const h = t.height + 24;
    const g = scene.add.graphics();
    // Ombre portée
    g.fillStyle(0x3a2412, 0.22);
    g.fillRoundedRect(-l / 2 + 6, -h + 6, l, h, 18);
    // Papier blanc + liseré
    g.fillStyle(0xffffff, 1);
    g.lineStyle(3, options.couleurBord ?? 0x2a211b, 0.85);
    g.fillRoundedRect(-l / 2, -h, l, h, 18);
    g.strokeRoundedRect(-l / 2, -h, l, h, 18);
    // Queue de la bulle
    g.fillTriangle(-12, -2, 12, -2, 0, 18);
    g.lineBetween(-12, 0, 0, 18);
    g.lineBetween(12, 0, 0, 18);
    t.setY(-12);
    this.conteneur = scene.add.container(0, 0, [g, t]).setDepth(9000);
    const decalage = options.hauteur ?? 250;
    this.conteneur.setData('decalage', decalage);
    this.majPosition();
    this.conteneur.setScale(0.2);
    scene.tweens.add({ targets: this.conteneur, scale: 1, duration: 260, ease: 'Back.easeOut' });
    scene.time.delayedCall(duree * 1000, () => this.fermer());
  }

  majPosition(): void {
    if (this.fini) return;
    const d = this.conteneur.getData('decalage') as number;
    // Reste dans les limites du monde (2000 px de large)
    const x = Phaser.Math.Clamp(this.suivre.x, 200, 1800);
    const y = Math.max(this.suivre.y - d, 150);
    this.conteneur.setPosition(x, y);
  }

  get estFermee(): boolean {
    return this.fini;
  }

  fermer(): void {
    if (this.fini) return;
    this.fini = true;
    this.scene.tweens.add({
      targets: this.conteneur,
      scale: 0,
      alpha: 0,
      duration: 180,
      onComplete: () => this.conteneur.destroy(),
    });
  }
}

/** Petite étiquette (ex. « E  Parler ») au-dessus d'un personnage. */
export function creerEtiquette(scene: Phaser.Scene, texte: string): Phaser.GameObjects.Container {
  const t = scene.add.text(0, 0, texte, { fontFamily: POLICE, fontSize: '20px', color: '#ffffff', fontStyle: '600' }).setOrigin(0.5);
  const l = t.width + 26;
  const h = t.height + 12;
  const g = scene.add.graphics();
  g.fillStyle(0x2a211b, 0.92);
  g.lineStyle(3, 0xffffff, 1);
  g.fillRoundedRect(-l / 2, -h / 2, l, h, h / 2);
  g.strokeRoundedRect(-l / 2, -h / 2, l, h, h / 2);
  return scene.add.container(0, 0, [g, t]).setDepth(9500);
}

/** Texte qui flotte vers le haut puis s'efface (ex. « −6 Sciences »). */
export function texteFlottant(scene: Phaser.Scene, x: number, y: number, texte: string, couleur: string): void {
  const t = scene.add
    .text(x, y, texte, {
      fontFamily: POLICE,
      fontSize: '28px',
      fontStyle: '700',
      color: couleur,
      stroke: '#ffffff',
      strokeThickness: 7,
    })
    .setOrigin(0.5)
    .setDepth(9800);
  scene.tweens.add({ targets: t, y: y - 70, alpha: { from: 1, to: 0 }, duration: 1600, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
}
