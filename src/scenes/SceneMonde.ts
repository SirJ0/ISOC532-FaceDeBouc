// Scène principale : la place vue de dessus, les passants, les experts et Camille.
// Caméra fixe sur un seul écran. La scène gère aussi la partie « monde »
// de la perte de contrôle (personnage incontrôlable, bousculades, secousses).

import Phaser from 'phaser';
import { dessinerSol, type Obstacle } from '../art/Papier';
import { genererTextures, NB_PNJ } from '../art/Textures';
import { Joueur } from '../entites/Joueur';
import { PNJ, type Zone } from '../entites/PNJ';
import { ExpertPNJ } from '../entites/ExpertPNJ';
import { Bulle, creerEtiquette, texteFlottant } from '../entites/Bulle';
import { EXPERTS, INFOS_THEMES, REGLAGES, REPLIQUES_JOUEUR, SEUIL_FIN, SEUIL_REPLIQUE, type Theme } from '../jeu/donnees';
import { partie } from '../jeu/Partie';
import { auHasard } from '../jeu/outils';

export const MONDE = { largeur: 2000, hauteur: 1200 };
/** Centre horizontal de la place (tout le décor est placé par rapport à lui). */
const C = MONDE.largeur / 2;
const L = MONDE.largeur;

/** Limites où les personnages peuvent marcher (le bord de la feuille « place »). */
const LIMITES = { xMin: 92, xMax: L - 92, yMin: 128, yMax: 1140 };
const VITESSE_JOUEUR = 240;

/** Zone d'errance de chaque expert, choisie pour ne pas se chevaucher. */
const ZONES_EXPERTS: Record<string, Zone> = {
  politologue: { x: 140, y: 430, l: C - 440, h: 360 },
  medecin: { x: C - 430, y: 880, l: 480, h: 220 },
  historienne: { x: C - 280, y: 150, l: 540, h: 220 },
  journaliste: { x: C + 300, y: 560, l: L - C - 440, h: 330 },
};

export class SceneMonde extends Phaser.Scene {
  private joueur!: Joueur;
  private pnjs: PNJ[] = [];
  private experts: ExpertPNJ[] = [];
  private obstacles: Obstacle[] = [];
  private bulles: Bulle[] = [];
  private etiquette!: Phaser.GameObjects.Container;
  private etiquetteTexte!: Phaser.GameObjects.Text;
  private expertProche: ExpertPNJ | null = null;
  private touches!: Record<'haut' | 'bas' | 'gauche' | 'droite' | 'haut2' | 'bas2' | 'gauche2' | 'droite2' | 'z' | 'q' | 'parler' | 'parler2', Phaser.Input.Keyboard.Key>;
  private panique: {
    debut: number;
    theme: Theme;
    violence: number;
    prochainVirage: number;
    prochaineSecousse: number;
    angle: number;
    cris: number;
  } | null = null;
  private fige = false;
  private desabonnements: (() => void)[] = [];
  /** Pastille au-dessus de Camille : « ! » au début, puis nombre de notifications. */
  private badge!: Phaser.GameObjects.Container;
  private badgeTexte!: Phaser.GameObjects.Text;
  private telephoneOuvert = false;
  private telephoneDejaOuvert = false;
  private notifications = 0;
  /** Instant où Camille a cessé de bouger (pour rappeler où elle est). */
  private immobileDepuis = 0;

  constructor() {
    super('Monde');
  }

  create(): void {
    this.pnjs = [];
    this.experts = [];
    this.bulles = [];
    this.panique = null;
    this.fige = false;
    this.expertProche = null;

    genererTextures(this);

    // Sol (une seule grande texture) et fontaine centrale
    const fontaine: Obstacle = { x: C, y: 610, r: 132 };
    if (!this.textures.exists('sol')) this.textures.addCanvas('sol', dessinerSol(MONDE.largeur, MONDE.hauteur, fontaine));
    this.add.image(0, 0, 'sol').setOrigin(0).setDepth(-10000);
    this.obstacles = [fontaine];
    this.placerDecor();

    // Passants
    const zonePlace: Zone = { x: 120, y: 150, l: L - 240, h: 960 };
    for (let i = 0; i < NB_PNJ; i++) {
      const [x, y] = this.positionLibre(zonePlace);
      this.pnjs.push(new PNJ(this, x, y, `pnj-${i}`, zonePlace));
    }
    // Experts
    for (const e of EXPERTS) {
      const zone = ZONES_EXPERTS[e.id] ?? zonePlace;
      const [x, y] = this.positionLibre(zone);
      this.experts.push(new ExpertPNJ(this, x, y, e, zone));
    }
    // Camille
    this.joueur = new Joueur(this, C, 920);
    this.joueur.surRetournement = () => partie.son.papier();
    this.joueur.surClic = () => {
      if (partie.etat === 'jeu') partie.emettre('basculerTelephone');
    };
    this.creerBadge();

    // Étiquette « E · Parler » au-dessus de l'expert proche
    this.etiquette = creerEtiquette(this, 'E · Parler');
    this.etiquetteTexte = this.etiquette.list[1] as Phaser.GameObjects.Text;
    this.etiquette.setVisible(false);

    // Clavier : flèches + ZQSD (AZERTY) + WASD (QWERTY), E ou Espace pour parler
    const K = Phaser.Input.Keyboard.KeyCodes;
    const kb = this.input.keyboard!;
    this.touches = {
      haut: kb.addKey(K.UP),
      bas: kb.addKey(K.DOWN),
      gauche: kb.addKey(K.LEFT),
      droite: kb.addKey(K.RIGHT),
      z: kb.addKey(K.Z),
      q: kb.addKey(K.Q),
      haut2: kb.addKey(K.W),
      gauche2: kb.addKey(K.A),
      bas2: kb.addKey(K.S),
      droite2: kb.addKey(K.D),
      // Sans capture : Espace doit rester utilisable sur les boutons HTML (écran titre, épilogue)
      parler: kb.addKey(K.E, false),
      parler2: kb.addKey(K.SPACE, false),
    };

    // Apparence du joueur et attitude des passants selon l'enfermement
    this.desabonnements.forEach((f) => f());
    this.desabonnements = [
      partie.on('apparence', (stade, theme) => {
        if (this.panique) return;
        if (this.joueur.majApparence(stade, theme)) partie.son.papier();
        const force = stade >= 2 ? (stade - 1) * 0.5 : 0;
        for (const p of this.pnjs) p.eviter = force > 0 ? { x: this.joueur.x, y: this.joueur.y, force } : null;
      }),
      partie.on('etat', () => this.majBadge()),
      partie.on('telephone', (ouvert) => {
        this.telephoneOuvert = ouvert;
        if (ouvert) this.telephoneDejaOuvert = true;
        this.majBadge();
      }),
      partie.on('notifications', (n) => {
        const monte = n > this.notifications;
        this.notifications = n;
        this.majBadge();
        if (monte) this.tweens.add({ targets: this.badge, scale: { from: 1.5, to: 1 }, duration: 400, ease: 'Back.easeOut' });
      }),
    ];
    this.telephoneOuvert = false;
    this.telephoneDejaOuvert = false;
    this.notifications = 0;
    this.events.once('shutdown', () => this.desabonnements.forEach((f) => f()));
  }

  /* ---------------- Décor ---------------- */

  private placerDecor(): void {
    const standee = (x: number, y: number, cle: string, origineY: number, obstacles: Obstacle[]) => {
      this.add.image(x + 8, y - 2, cle).setOrigin(0.5, origineY).setTintFill(0x3a2412).setAlpha(0.18).setDepth(y - 1);
      this.add.image(x, y, cle).setOrigin(0.5, origineY).setDepth(y);
      this.obstacles.push(...obstacles);
    };
    // Arbres sur les pelouses
    for (const [x, y, v] of [
      [220, 250, 0],
      [L - 220, 240, 1],
      [250, 1070, 1],
      [L - 210, 1060, 0],
      [420, 190, 1],
      [L - 430, 1110, 1],
    ] as const) {
      standee(x, y, `arbre-${v}`, 0.965, [{ x, y: y - 4, r: 24 }]);
    }
    // Bancs
    for (const [x, y] of [
      [C - 370, 360],
      [C + 370, 960],
    ]) {
      standee(x, y, 'banc', 0.96, [
        { x: x - 55, y: y - 8, r: 26 },
        { x, y: y - 8, r: 26 },
        { x: x + 55, y: y - 8, r: 26 },
      ]);
    }
    // Lampadaires autour de la fontaine
    for (const [x, y] of [
      [C - 240, 430],
      [C + 240, 430],
      [C - 240, 800],
      [C + 240, 800],
    ]) {
      standee(x, y, 'lampadaire', 0.975, [{ x, y: y - 4, r: 12 }]);
    }
    // Terrasse de café
    for (const [x, y, v] of [
      [L - 480, 460, 0],
      [L - 340, 420, 1],
      [L - 230, 470, 0],
    ] as const) {
      standee(x, y, `parasol-${v}`, 0.95, [{ x, y: y - 12, r: 40 }]);
    }
  }

  private positionLibre(zone: Zone): [number, number] {
    for (let essai = 0; essai < 60; essai++) {
      const x = zone.x + Math.random() * zone.l;
      const y = zone.y + Math.random() * zone.h;
      const libre = this.obstacles.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + 40);
      if (libre) return [x, y];
    }
    return [zone.x + zone.l / 2, zone.y + zone.h / 2];
  }

  /* ---------------- Boucle principale ---------------- */

  update(_temps: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    partie.emettre('tick', dt);
    if (this.fige) return;

    if (this.panique) this.mettreAJourPanique(dt);
    else this.controlerJoueur();

    for (const p of this.pnjs) {
      if (p.eviter) p.eviter = { ...p.eviter, x: this.joueur.x, y: this.joueur.y };
      p.penser(dt);
    }
    for (const e of this.experts) e.penser(dt);

    for (const c of [this.joueur, ...this.pnjs, ...this.experts]) c.avancer(dt);
    this.resoudreCollisions();

    if (!this.panique) this.gererExpertProche();
    this.badge.setPosition(this.joueur.x + 46, this.joueur.y - 262);
    this.surveillerImmobilite();
    this.bulles = this.bulles.filter((b) => !b.estFermee);
    for (const b of this.bulles) b.majPosition();
  }

  private controlerJoueur(): void {
    const t = this.touches;
    let dx = 0;
    let dy = 0;
    if (partie.etat === 'jeu') {
      if (t.gauche.isDown || t.q.isDown || t.gauche2.isDown) dx -= 1;
      if (t.droite.isDown || t.droite2.isDown) dx += 1;
      if (t.haut.isDown || t.z.isDown || t.haut2.isDown) dy -= 1;
      if (t.bas.isDown || t.bas2.isDown) dy += 1;
    }
    const n = Math.hypot(dx, dy) || 1;
    this.joueur.vx = (dx / n) * VITESSE_JOUEUR;
    this.joueur.vy = (dy / n) * VITESSE_JOUEUR;

    const parler = Phaser.Input.Keyboard.JustDown(t.parler) || Phaser.Input.Keyboard.JustDown(t.parler2);
    if (parler && partie.etat === 'jeu' && this.expertProche?.disponible) this.parlerA(this.expertProche);
  }

  private resoudreCollisions(): void {
    const corps = [this.joueur, ...this.pnjs, ...this.experts];
    for (let i = 0; i < corps.length; i++) {
      for (let j = i + 1; j < corps.length; j++) {
        const a = corps[i];
        const b = corps[j];
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * 1.6; // le sol est vu en légère perspective
        const d = Math.hypot(dx, dy);
        const min = a.rayon + b.rayon;
        if (d >= min || d === 0) continue;
        const nx = dx / d;
        const ny = dy / d;
        const recouvrement = min - d;
        if (a === this.joueur && this.panique && b instanceof PNJ) {
          // Le joueur fonce dans les passants : bousculade
          b.placer(b.x + nx * recouvrement, b.y + (ny * recouvrement) / 1.6);
          if (!b.estBouscule) {
            b.bousculer(nx * 520, ny * 340);
            if (this.panique.cris < 6 && Math.random() < 0.5) {
              this.panique.cris++;
              this.bulles.push(new Bulle(this, b, auHasard(['Hé !', 'Aïe !', 'Mais ça va pas ?', 'Doucement !']), 1.4, { hauteur: 240 }));
            }
          }
          continue;
        }
        // Partage du recouvrement (le joueur est plus « lourd »)
        const partA = a === this.joueur ? 0.25 : 0.5;
        a.placer(a.x - nx * recouvrement * partA, a.y - (ny * recouvrement * partA) / 1.6);
        b.placer(b.x + nx * recouvrement * (1 - partA), b.y + (ny * recouvrement * (1 - partA)) / 1.6);
      }
    }
    // Obstacles fixes et bords de la place
    for (const c of corps) {
      // Le sol est dessiné vu de dessus : les obstacles sont de vrais cercles
      for (const o of this.obstacles) {
        const dx = c.x - o.x;
        const dy = c.y - o.y;
        const d = Math.hypot(dx, dy);
        const min = o.r + c.rayon * 0.6;
        if (d < min && d > 0) c.placer(o.x + (dx / d) * min, o.y + (dy / d) * min);
      }
      c.placer(Phaser.Math.Clamp(c.x, LIMITES.xMin, LIMITES.xMax), Phaser.Math.Clamp(c.y, LIMITES.yMin, LIMITES.yMax));
    }
  }

  /* ---------------- Experts ---------------- */

  private gererExpertProche(): void {
    let meilleur: ExpertPNJ | null = null;
    let dMin: number = REGLAGES.experts.distanceInteraction;
    for (const e of this.experts) {
      const d = Math.hypot(e.x - this.joueur.x, (e.y - this.joueur.y) * 1.4);
      if (d < dMin) {
        dMin = d;
        meilleur = e;
      }
    }
    this.expertProche = meilleur;
    const visible = !!meilleur && partie.etat === 'jeu';
    this.etiquette.setVisible(visible);
    if (meilleur && visible) {
      const texte = meilleur.disponible ? `E · Parler à ${meilleur.infos.nom}` : `${meilleur.infos.nom} reprend son souffle…`;
      if (this.etiquetteTexte.text !== texte) this.majEtiquette(texte);
      // Sous les pieds, pour ne jamais masquer la bulle de dialogue
      this.etiquette.setPosition(meilleur.x, meilleur.y + 34);
    }
  }

  private majEtiquette(texte: string): void {
    this.etiquette.destroy();
    this.etiquette = creerEtiquette(this, texte);
    this.etiquetteTexte = this.etiquette.list[1] as Phaser.GameObjects.Text;
  }

  private parlerA(expert: ExpertPNJ): void {
    const theme = expert.infos.jauge;
    const jauge = partie.jauges.valeur(theme);
    const { replique, baisse } = expert.parler(jauge);
    expert.regarderVers(this.joueur.x);
    this.joueur.regarderVers(expert.x);
    partie.stats.expertsConsultes++;
    partie.son.paroles();
    this.bulles.push(
      new Bulle(this, expert, replique, 4.4, { hauteur: 250, couleurBord: Phaser.Display.Color.HexStringToColor(INFOS_THEMES[theme].couleur).color }),
    );
    this.time.delayedCall(700, () => {
      // On ne peut pas descendre sous 0 : on affiche la baisse réellement appliquée
      const effective = Math.min(baisse, partie.jauges.valeur(theme));
      partie.jauges.ajouter(theme, -baisse);
      if (effective < 0.05) return;
      partie.son.apaisement();
      const info = INFOS_THEMES[theme];
      const texte = effective.toFixed(effective < 10 ? 1 : 0).replace('.', ',');
      texteFlottant(this, this.joueur.x, this.joueur.y - 300, `−${texte} ${info.court}`, info.couleur);
    });
    // Très enfermé, le personnage ne veut plus rien entendre
    if (jauge >= SEUIL_REPLIQUE * SEUIL_FIN) {
      this.time.delayedCall(1700, () => {
        this.bulles.push(new Bulle(this, this.joueur, auHasard(REPLIQUES_JOUEUR), 3, { hauteur: 400, italique: true }));
        partie.son.paroles(true);
      });
    }
  }

  /** Après 12 s sans bouger, le repère « toi » réapparaît. */
  private surveillerImmobilite(): void {
    this.joueur.majRepere();
    if (partie.etat !== 'jeu' || this.panique) return;
    if (Math.hypot(this.joueur.vx, this.joueur.vy) > 1) {
      this.immobileDepuis = this.time.now;
      return;
    }
    if (this.time.now - this.immobileDepuis > 12_000) {
      this.joueur.montrerRepere(4);
      this.immobileDepuis = this.time.now;
    }
  }

  /* ---------------- Pastille de notifications au-dessus de Camille ---------------- */

  private creerBadge(): void {
    const g = this.add.graphics();
    g.fillStyle(0x3a2412, 0.25);
    g.fillCircle(3, 4, 22);
    g.fillStyle(0xe0483b, 1);
    g.lineStyle(4, 0xffffff, 1);
    g.fillCircle(0, 0, 22);
    g.strokeCircle(0, 0, 22);
    this.badgeTexte = this.add
      .text(0, 1, '!', { fontFamily: '"Fredoka", sans-serif', fontSize: '26px', fontStyle: '700', color: '#ffffff' })
      .setOrigin(0.5);
    this.badge = this.add.container(0, 0, [g, this.badgeTexte]).setDepth(9700).setVisible(false);
    this.badge.setSize(48, 48).setInteractive({ useHandCursor: true });
    this.badge.on('pointerdown', () => this.joueur.surClic?.());
    this.tweens.add({ targets: this.badge, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** « ! » tant que le joueur n'a jamais sorti son téléphone, puis le nombre de notifications. */
  majBadge(): void {
    if (!this.badge) return;
    const enJeu = partie.etat === 'jeu' || partie.etat === 'pause';
    const visible = enJeu && !this.telephoneOuvert && !this.panique && (!this.telephoneDejaOuvert || this.notifications > 0);
    this.badge.setVisible(visible);
    this.badgeTexte.setText(this.telephoneDejaOuvert ? String(this.notifications) : '!');
  }

  /* ---------------- Message d'accueil dans le monde ---------------- */

  direBonjour(): void {
    this.majBadge();
    // Le repère « toi » apparaît une fois la bulle d'accueil refermée
    this.time.delayedCall(3700, () => this.joueur.montrerRepere(8));
    this.immobileDepuis = this.time.now;
    this.bulles.push(new Bulle(this, this.joueur, 'Bon. Voyons ce qu’il y a sur Face de bouc…', 3.5, { hauteur: 300 }));
  }

  /* ---------------- Fin de partie (côté monde) ---------------- */

  /** Étape 1 : le personnage échappe au joueur. */
  perteControle(theme: Theme, violence: number): void {
    this.etiquette.setVisible(false);
    this.badge.setVisible(false);
    this.joueur.activerClic(false);
    this.joueur.cacherRepere();
    this.bulles.forEach((b) => b.fermer());
    this.joueur.majApparence(3, theme, true);
    for (const p of this.pnjs) p.eviter = { x: this.joueur.x, y: this.joueur.y, force: 1.6 };
    // (les fissures, elles, couvrent toute la page : voir src/fin/Fissures.ts)

    this.panique = {
      debut: this.time.now,
      theme,
      violence,
      prochainVirage: 0,
      prochaineSecousse: 0,
      angle: Math.random() * Math.PI * 2,
      cris: 0,
    };
    this.bulles.push(new Bulle(this, this.joueur, auHasard(['Vous ne comprenez RIEN !', 'Laissez-moi !', 'Ouvrez les yeux !!!']), 2.2, { hauteur: 300 }));
  }

  private mettreAJourPanique(dt: number): void {
    const p = this.panique!;
    const k = Math.min(1, (this.time.now - p.debut) / 10000);

    // Déplacements erratiques, de plus en plus rapides, souvent en rond
    if (this.time.now > p.prochainVirage) {
      p.prochainVirage = this.time.now + 250 + Math.random() * 550;
      p.angle += (Math.random() < 0.5 ? 1 : -1) * (0.8 + Math.random() * 2.2);
    }
    p.angle += dt * 3.2; // tourne en rond
    const vitesse = 230 + 260 * k * p.violence;
    this.joueur.vx = Math.cos(p.angle) * vitesse;
    this.joueur.vy = Math.sin(p.angle) * vitesse;

    // Tremblement de l'image
    if (this.time.now > p.prochaineSecousse) {
      p.prochaineSecousse = this.time.now + 380;
      this.cameras.main.shake(420, 0.002 + 0.011 * k * p.violence);
    }
  }

  /** Étape 2 : on fige le monde (l'image va se détacher comme un écran). */
  figer(): void {
    this.fige = true;
    this.cameras.main.resetFX();
    this.joueur.vx = 0;
    this.joueur.vy = 0;
  }
}
