// Tous les sons sont synthétisés avec la Web Audio API : aucun fichier audio.
// Chaîne : sources → bus → distorsion (WaveShaper) → volume maître → sortie.
// La distorsion est neutre pendant la partie et monte pendant la fin.
// La musique de fond est composée en direct par src/audio/Musique.ts.

import { Musique } from './Musique';

export class Son {
  private ctx: AudioContext | null = null;
  private bus!: GainNode;
  private distorsion!: WaveShaperNode;
  private maitre!: GainNode;
  private musique: Musique | null = null;
  private bruitPanique: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private ventilateur: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private muet = false;

  /** À appeler depuis un clic (les navigateurs exigent un geste de l'utilisateur). */
  demarrer(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return; // pas de son disponible : le jeu continue sans
    }
    const c = this.ctx;
    this.bus = c.createGain();
    this.distorsion = c.createWaveShaper();
    this.distorsion.oversample = '2x';
    this.maitre = c.createGain();
    this.maitre.gain.value = this.muet ? 0 : 0.8;
    this.bus.connect(this.distorsion).connect(this.maitre).connect(c.destination);
    this.regleDistorsion(0);
  }

  get actif(): boolean {
    return !!this.ctx;
  }

  basculerMuet(): boolean {
    this.muet = !this.muet;
    if (this.ctx) this.maitre.gain.setTargetAtTime(this.muet ? 0 : 0.8, this.ctx.currentTime, 0.05);
    return this.muet;
  }

  /* ---------------- Briques de base ---------------- */

  private bip(type: OscillatorType, f0: number, f1: number, duree: number, volume: number, retard = 0): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + retard;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + duree + 0.05);
  }

  private tamponBruit(secondes: number): AudioBuffer {
    const c = this.ctx!;
    const b = c.createBuffer(1, Math.floor(c.sampleRate * secondes), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  private souffle(f0: number, f1: number, duree: number, volume: number, q = 1.2): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.tamponBruit(duree + 0.05);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + duree);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(f).connect(g).connect(this.bus);
    s.start(t);
  }

  /* ---------------- Sons du jeu ---------------- */

  /** J'aime */
  pop(): void {
    this.bip('sine', 420, 880, 0.12, 0.22);
  }
  /** Partager */
  partage(): void {
    this.souffle(600, 3200, 0.28, 0.25);
    this.bip('triangle', 660, 990, 0.16, 0.1, 0.05);
  }
  /** Passer */
  tic(): void {
    this.bip('square', 1400, 900, 0.035, 0.05);
  }
  /** Nouveau post poussé par l'algorithme */
  nouveauPost(): void {
    this.bip('sine', 1320, 1250, 0.09, 0.035);
  }
  /** Notification de réactions reçues */
  notification(): void {
    this.bip('sine', 988, 988, 0.14, 0.12);
    this.bip('sine', 1319, 1319, 0.22, 0.12, 0.11);
  }
  /** Quelques syllabes pour une réplique */
  paroles(grave = false): void {
    const base = grave ? 160 : 230;
    for (let i = 0; i < 5; i++) {
      const f = base + Math.random() * base * 0.6;
      this.bip('triangle', f, f * 0.92, 0.07, 0.07, i * 0.085);
    }
  }
  /** Téléphone rangé qui vibre : une notification attend */
  vibration(): void {
    this.bip('square', 110, 100, 0.09, 0.035);
    this.bip('square', 110, 100, 0.09, 0.035, 0.14);
  }
  /** Bruit de feuille de papier retournée */
  papier(): void {
    this.souffle(2500, 5000, 0.08, 0.05, 0.7);
  }
  /** Jauge qui baisse grâce à un expert */
  apaisement(): void {
    this.bip('sine', 660, 440, 0.5, 0.08);
  }

  /* ---------------- Musique de fond (src/audio/Musique.ts) ---------------- */

  /** Lance la musique joyeuse (au début de la partie, après la problématique). */
  lancerMusique(): void {
    if (!this.ctx) return;
    this.musique ??= new Musique(this.ctx, this.bus);
    this.musique.demarrer();
  }

  /** La musique s'intensifie quand une jauge approche du seuil de fin (0..1). */
  majAmbiance(niveau: number): void {
    this.musique?.definirIntensite(niveau);
  }

  /** Pause du jeu : tout le son est suspendu (la musique reprend au même endroit). */
  suspendre(pause: boolean): void {
    if (!this.ctx) return;
    void (pause ? this.ctx.suspend() : this.ctx.resume());
  }

  private courbe(quantite: number): Float32Array<ArrayBuffer> {
    const n = 1024;
    const courbe = new Float32Array(new ArrayBuffer(n * 4));
    const k = quantite * 300;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      courbe[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return courbe;
  }

  private regleDistorsion(q: number): void {
    this.distorsion.curve = this.courbe(q);
  }

  /** Fin de partie, étape 1 : montée de bruit et de distorsion (k de 0 à 1). */
  panique(k: number, violence: number): void {
    const c = this.ctx;
    if (!c) return;
    this.regleDistorsion(Math.min(1, k * violence));
    if (!this.bruitPanique) {
      const source = c.createBufferSource();
      source.buffer = this.tamponBruit(2);
      source.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const gain = c.createGain();
      gain.gain.value = 0;
      source.connect(f).connect(gain).connect(this.bus);
      source.start();
      this.bruitPanique = { source, gain };
    }
    this.bruitPanique.gain.gain.setTargetAtTime(0.25 * k * violence, c.currentTime, 0.1);
    // La musique s'emballe jusqu'à l'absurde
    this.musique?.emballer(k);
  }

  /** Fin de partie, étape 2 : coupure brutale, puis seulement un léger bourdonnement. */
  coupure(): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(this.bus.gain.value, t);
    this.bus.gain.linearRampToValueAtTime(0, t + 0.08);
    window.setTimeout(() => {
      this.arreterSources();
      this.regleDistorsion(0);
      this.bus.gain.setValueAtTime(1, c.currentTime);
      this.lancerVentilateur();
    }, 400);
  }

  private lancerVentilateur(): void {
    const c = this.ctx!;
    const source = c.createBufferSource();
    source.buffer = this.tamponBruit(3);
    source.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 260;
    const gain = c.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(0.09, c.currentTime, 1.5);
    source.connect(f).connect(gain).connect(this.bus);
    source.start();
    this.ventilateur = { source, gain };
  }

  /** L'écran du téléphone s'éteint d'un coup : déclic sec, puis plus rien. */
  extinction(): void {
    this.arreterSources();
    this.bip('square', 2200, 1800, 0.018, 0.08);
    this.bip('sine', 140, 55, 0.16, 0.3);
  }

  /** Zoom final dans le téléphone éteint : grondement qui enfle, souffle, puis choc sourd. */
  zoom(secondes: number): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.tamponBruit(secondes + 0.1);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(70, t);
    f.frequency.exponentialRampToValueAtTime(700, t + secondes);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + secondes);
    g.gain.linearRampToValueAtTime(0, t + secondes + 0.06);
    s.connect(f).connect(g).connect(this.bus);
    s.start(t);
    window.setTimeout(() => this.souffle(300, 6000, secondes * 0.45, 0.3, 0.8), secondes * 550);
    this.bip('sine', 120, 38, 0.6, 0.4, secondes);
  }

  /** Fin : silence complet. */
  silence(): void {
    if (!this.ctx) return;
    this.arreterSources();
  }

  /** Épilogue : le ventilateur s'efface doucement. */
  apaiser(): void {
    if (!this.ctx || !this.ventilateur) return;
    this.ventilateur.gain.gain.setTargetAtTime(0.03, this.ctx.currentTime, 2);
  }

  private arreterSources(): void {
    this.musique?.arreter();
    this.musique = null;
    this.bruitPanique?.source.stop();
    this.bruitPanique?.gain.disconnect();
    this.bruitPanique = null;
    this.ventilateur?.source.stop();
    this.ventilateur?.gain.disconnect();
    this.ventilateur = null;
  }

  /** Remet tout à zéro pour une nouvelle partie. */
  reinitialiser(): void {
    if (!this.ctx) return;
    this.arreterSources();
    this.regleDistorsion(0);
    this.bus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bus.gain.setValueAtTime(1, this.ctx.currentTime);
    void this.ctx.resume();
  }
}
