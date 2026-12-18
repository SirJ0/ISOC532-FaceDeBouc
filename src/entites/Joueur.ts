// Le personnage du joueur (Camille) : téléphone en main, apparence qui change
// avec les jauges (couleur, expression, posture).
// Pour qu'on la repère d'un coup d'œil parmi les passants :
//   - elle est plus grande (×1,3) et porte un contour épais de sa couleur ;
//   - un halo pulse sous ses pieds ;
//   - un repère « toi » apparaît au début et quand elle reste immobile.

import Phaser from 'phaser';
import { Personnage } from './Personnage';
import { couleurJoueur, textureJoueur } from '../art/Textures';
import { POLICE } from './Bulle';
import { hexVersNombre } from '../jeu/outils';
import type { Theme } from '../jeu/donnees';

export class Joueur extends Personnage {
  private anneau: Phaser.GameObjects.Graphics;
  private halo: Phaser.GameObjects.Graphics;
  private repere: Phaser.GameObjects.Container;
  private finRepere = 0;
  private stade = -1;
  private theme: Theme | null = null;
  /** Appelé à chaque retournement (bruit de papier). */
  surRetournement?: () => void;
  /** Appelé quand on clique sur Camille (sortir / ranger le téléphone). */
  surClic?: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, textureJoueur(scene, 0, null));
    this.rayon = 28;
    this.halo = scene.add.graphics();
    this.anneau = scene.add.graphics();
    this.conteneur.addAt(this.anneau, 0);
    this.conteneur.addAt(this.halo, 0);
    this.definirEchelle(1.3);
    this.ombreSol.setScale(1.2, 1.2);
    this.majAnneau();
    // Le halo grandit et s'efface en boucle, comme une onde
    scene.tweens.add({ targets: this.halo, scale: { from: 0.7, to: 1.35 }, alpha: { from: 0.9, to: 0 }, duration: 1500, repeat: -1, ease: 'Sine.easeOut' });

    // Repère « toi » au-dessus de la tête
    const fleche = scene.add.graphics();
    fleche.fillStyle(0x2a211b, 1);
    fleche.lineStyle(4, 0xffffff, 1);
    fleche.fillRoundedRect(-34, -58, 68, 36, 18);
    fleche.strokeRoundedRect(-34, -58, 68, 36, 18);
    fleche.fillTriangle(-11, -24, 11, -24, 0, -8);
    const texte = scene.add.text(0, -40, 'toi', { fontFamily: POLICE, fontSize: '24px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
    this.repere = scene.add.container(0, -282, [fleche, texte]).setVisible(false);
    this.conteneur.add(this.repere);
    scene.tweens.add({ targets: this.repere, y: -296, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Clic sur Camille : sortir ou ranger le téléphone
    this.sprite.setInteractive({ useHandCursor: true });
    this.sprite.on('pointerdown', () => this.surClic?.());
    this.sprite.on('pointerover', () => this.sprite.setTint(0xfff3d6));
    this.sprite.on('pointerout', () => this.sprite.clearTint());
  }

  /** Coupe ou rétablit le clic (pendant la fin de partie). */
  activerClic(actif: boolean): void {
    if (actif) this.sprite.setInteractive({ useHandCursor: true });
    else this.sprite.disableInteractive();
  }

  /** Met à jour l'apparence ; renvoie vrai si elle a changé. */
  majApparence(stade: number, theme: Theme | null, colere = false): boolean {
    const themeEffectif = stade === 0 ? null : theme;
    if (stade === this.stade && themeEffectif === this.theme && !colere) return false;
    this.stade = stade;
    this.theme = themeEffectif;
    this.changerTexture(textureJoueur(this.scene, stade, themeEffectif, colere));
    this.majAnneau();
    // Petit « pop » de papier pour signaler le changement
    this.scene.tweens.add({
      targets: this.conteneur,
      scaleY: { from: 0.86, to: 1 },
      duration: 260,
      ease: 'Back.easeOut',
    });
    return true;
  }

  private majAnneau(): void {
    const couleur = hexVersNombre(couleurJoueur(Math.max(0, this.stade), this.theme));
    this.anneau.clear();
    this.anneau.fillStyle(couleur, 0.22);
    this.anneau.fillEllipse(0, -2, 104, 36);
    this.anneau.lineStyle(7, 0xffffff, 0.95);
    this.anneau.strokeEllipse(0, -2, 104, 36);
    this.anneau.lineStyle(4, couleur, 1);
    this.anneau.strokeEllipse(0, -2, 104, 36);
    this.halo.clear();
    this.halo.lineStyle(5, couleur, 1);
    this.halo.strokeEllipse(0, -2, 120, 42);
  }

  /** Affiche le repère « toi » pendant quelques secondes. */
  montrerRepere(secondes: number): void {
    this.finRepere = this.scene.time.now + secondes * 1000;
    this.repere.setVisible(true);
  }

  cacherRepere(): void {
    this.finRepere = 0;
    this.repere.setVisible(false);
  }

  /** À appeler à chaque image : masque le repère quand son temps est écoulé. */
  majRepere(): void {
    if (this.repere.visible && this.scene.time.now > this.finRepere) this.repere.setVisible(false);
  }

  protected override auRetournement(): void {
    this.surRetournement?.();
  }
}
