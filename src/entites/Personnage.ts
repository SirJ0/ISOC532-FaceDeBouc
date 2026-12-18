// Personnage générique en papier découpé : sprite, ombre portée, ombre au sol,
// petite marche « balancée » et retournement façon feuille de papier
// quand il change de direction.

import Phaser from 'phaser';
import { PERSO } from '../art/Papier';

export class Personnage {
  readonly conteneur: Phaser.GameObjects.Container;
  protected sprite: Phaser.GameObjects.Image;
  protected ombre: Phaser.GameObjects.Image;
  protected ombreSol: Phaser.GameObjects.Image;

  /** Vitesse courante (px/s), utilisée par la scène pour les collisions. */
  vx = 0;
  vy = 0;
  /** Rayon de collision au niveau des pieds. */
  rayon = 22;
  /** 1 = tourné vers la droite (texture normale), -1 = vers la gauche (retournée). */
  private sens: 1 | -1 = 1;
  private retournement?: Phaser.Tweens.TweenChain;
  private phaseMarche = Math.random() * 10;
  protected echelle = 1;

  constructor(
    protected scene: Phaser.Scene,
    x: number,
    y: number,
    cleTexture: string,
  ) {
    this.ombreSol = scene.add.image(0, -2, 'ombre-sol').setScale(0.9, 1);
    // Ombre portée : la même silhouette, remplie de sombre et décalée
    this.ombre = scene.add
      .image(7, -2, cleTexture)
      .setOrigin(0.5, PERSO.piedY / PERSO.hauteur)
      .setTintFill(0x3a2412)
      .setAlpha(0.2);
    this.sprite = scene.add.image(0, 0, cleTexture).setOrigin(0.5, PERSO.piedY / PERSO.hauteur);
    this.conteneur = scene.add.container(x, y, [this.ombreSol, this.ombre, this.sprite]);
    this.conteneur.setDepth(y);
  }

  get x(): number {
    return this.conteneur.x;
  }
  get y(): number {
    return this.conteneur.y;
  }

  placer(x: number, y: number): void {
    this.conteneur.setPosition(x, y);
    this.conteneur.setDepth(y);
  }

  changerTexture(cle: string): void {
    this.sprite.setTexture(cle);
    this.ombre.setTexture(cle);
  }

  definirEchelle(e: number): void {
    this.echelle = e;
    this.sprite.setScale(e);
    this.ombre.setScale(e);
  }

  /**
   * Avance selon la vitesse (vx, vy) pendant dt secondes, anime la marche
   * et déclenche le retournement si la direction horizontale change.
   */
  avancer(dt: number): void {
    const x = this.conteneur.x + this.vx * dt;
    const y = this.conteneur.y + this.vy * dt;
    this.placer(x, y);

    const vitesse = Math.hypot(this.vx, this.vy);
    if (vitesse > 8) {
      this.phaseMarche += dt * (6 + vitesse / 30);
      const rebond = Math.abs(Math.sin(this.phaseMarche)) * 5;
      this.sprite.y = -rebond;
      this.ombre.y = -2 - rebond * 0.4;
      this.sprite.rotation = Math.sin(this.phaseMarche) * 0.07;
      this.ombre.rotation = this.sprite.rotation;
    } else {
      // Retour progressif à la position de repos
      this.sprite.y *= 0.8;
      this.sprite.rotation *= 0.8;
      this.ombre.rotation = this.sprite.rotation;
    }

    if (Math.abs(this.vx) > 12) {
      const voulu: 1 | -1 = this.vx > 0 ? 1 : -1;
      if (voulu !== this.sens) this.retourner(voulu);
    }
  }

  /** Retournement « feuille de papier » : on écrase en largeur, on inverse, on rouvre. */
  protected retourner(sens: 1 | -1): void {
    this.sens = sens;
    this.retournement?.stop();
    const c = this.conteneur;
    this.retournement = this.scene.tweens.chain({
      targets: c,
      tweens: [
        { scaleX: 0.04, duration: 85, ease: 'Sine.easeIn' },
        {
          scaleX: 1,
          duration: 110,
          ease: 'Back.easeOut',
          onStart: () => {
            this.sprite.setFlipX(sens === -1);
            this.ombre.setFlipX(sens === -1);
          },
        },
      ],
    });
    this.auRetournement();
  }

  /** Point d'extension (bruit de papier pour le joueur). */
  protected auRetournement(): void {}

  /** Fait face à un point (utile quand on parle à quelqu'un). */
  regarderVers(x: number): void {
    const voulu: 1 | -1 = x >= this.x ? 1 : -1;
    if (voulu !== this.sens) this.retourner(voulu);
  }

  detruire(): void {
    this.conteneur.destroy();
  }
}
