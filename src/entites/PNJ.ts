// Passants ordinaires : errance aléatoire avec pauses.
// Ils peuvent être bousculés (fin de partie) et, quand le joueur est très
// enfermé, ils ont tendance à l'éviter.

import Phaser from 'phaser';
import { Personnage } from './Personnage';

export interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

export class PNJ extends Personnage {
  protected cibleX = 0;
  protected cibleY = 0;
  protected enPause = 0;
  protected vitesseMarche = 40 + Math.random() * 35;
  private bousculade = 0;
  /** Point à éviter (le joueur), et force d'évitement (0 = aucune). */
  eviter: { x: number; y: number; force: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    cle: string,
    protected zone: Zone,
  ) {
    super(scene, x, y, cle);
    this.choisirCible();
    this.enPause = Math.random() * 2;
  }

  protected choisirCible(): void {
    this.cibleX = this.zone.x + Math.random() * this.zone.l;
    this.cibleY = this.zone.y + Math.random() * this.zone.h;
  }

  /** Comportement d'errance ; appelé à chaque image avant avancer(). */
  penser(dt: number): void {
    if (this.bousculade > 0) {
      // Glissade après une bousculade : la vitesse s'amortit
      this.bousculade -= dt;
      this.vx *= 0.9;
      this.vy *= 0.9;
      return;
    }
    if (this.enPause > 0) {
      this.enPause -= dt;
      this.vx = 0;
      this.vy = 0;
      if (this.enPause <= 0) this.choisirCible();
      return;
    }
    let dx = this.cibleX - this.x;
    let dy = this.cibleY - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) {
      this.enPause = 1 + Math.random() * 3.5;
      this.vx = 0;
      this.vy = 0;
      return;
    }
    dx /= d;
    dy /= d;
    // Évitement du joueur
    if (this.eviter && this.eviter.force > 0) {
      const ex = this.x - this.eviter.x;
      const ey = this.y - this.eviter.y;
      const de = Math.hypot(ex, ey);
      if (de < 260 && de > 1) {
        const f = this.eviter.force * (1 - de / 260) * 2.2;
        dx += (ex / de) * f;
        dy += (ey / de) * f;
        const n = Math.hypot(dx, dy) || 1;
        dx /= n;
        dy /= n;
      }
    }
    this.vx = dx * this.vitesseMarche;
    this.vy = dy * this.vitesseMarche;
  }

  /** Reçoit une poussée (le joueur fonce dedans pendant la perte de contrôle). */
  bousculer(px: number, py: number): void {
    this.vx = px;
    this.vy = py;
    this.bousculade = 0.7;
    this.enPause = 0;
    this.scene.tweens.add({ targets: this.conteneur, angle: { from: px > 0 ? 12 : -12, to: 0 }, duration: 500, ease: 'Elastic.easeOut' });
  }

  get estBouscule(): boolean {
    return this.bousculade > 0;
  }
}
