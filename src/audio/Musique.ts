// Musique de fond joyeuse, composée en direct avec la Web Audio API (aucun fichier).
// Boucle pop en do majeur (Do – Sol – La mineur – Fa), façon marimba.
// Elle s'intensifie avec la jauge la plus haute (0 → 1) :
//   - le tempo passe de 100 à 160 battements par minute ;
//   - des instruments s'ajoutent : basse, grosse caisse, claquements, charleston,
//     mélodie, puis arpèges deux fois plus rapides ;
//   - le volume monte un peu.
// Technique : un « planificateur » appelé toutes les 25 ms programme les notes
// des 120 prochaines millisecondes sur l'horloge audio (timing précis).

/** Numéro MIDI → fréquence (Hz). */
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Les 4 accords de la boucle (notes MIDI : fondamentale, tierce, quinte). */
const ACCORDS = [
  [60, 64, 67], // Do
  [55, 59, 62], // Sol
  [57, 60, 64], // La mineur
  [53, 57, 60], // Fa
];

/** Ordre des notes de l'arpège sur 8 croches (indices dans l'accord, +12 = octave). */
const ARPEGE = [0, 1, 2, 1, 12, 2, 1, 2];

/** Mélodie : 8 croches par mesure, null = silence. */
const MELODIE: (number | null)[][] = [
  [76, 79, null, 81, 79, null, 76, 74],
  [74, null, 71, 74, 79, null, 74, null],
  [72, 76, null, 81, 79, 76, null, 72],
  [69, 72, null, 77, 76, null, 72, 74],
];

export class Musique {
  private sortie: GainNode;
  private bruit: AudioBuffer;
  private minuterie: number | undefined;
  private prochaineNote = 0;
  private pas = 0; // en doubles croches
  private intensite = 0;
  private intensiteCible = 0;
  private acceleration = 0; // bonus de tempo pendant la perte de contrôle

  constructor(
    private ctx: AudioContext,
    destination: AudioNode,
  ) {
    this.sortie = ctx.createGain();
    this.sortie.gain.value = 0.0001;
    this.sortie.connect(destination);
    this.bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  demarrer(): void {
    if (this.minuterie !== undefined) return;
    this.prochaineNote = this.ctx.currentTime + 0.12;
    this.pas = 0;
    this.sortie.gain.setTargetAtTime(this.volume(), this.ctx.currentTime, 1.2);
    this.minuterie = window.setInterval(() => this.planifier(), 25);
  }

  arreter(fondu = 0.05): void {
    window.clearInterval(this.minuterie);
    this.minuterie = undefined;
    this.sortie.gain.cancelScheduledValues(this.ctx.currentTime);
    this.sortie.gain.setTargetAtTime(0.0001, this.ctx.currentTime, fondu);
  }

  /** Intensité voulue (0 = calme, 1 = une jauge touche le seuil de fin). */
  definirIntensite(r: number): void {
    this.intensiteCible = Math.max(0, Math.min(1, r));
  }

  /** Perte de contrôle : la musique s'emballe (k de 0 à 1). */
  emballer(k: number): void {
    this.intensiteCible = 1;
    this.acceleration = 70 * k;
  }

  private volume(): number {
    return 0.22 + 0.12 * this.intensite;
  }

  private tempo(): number {
    return 100 + 60 * Math.pow(this.intensite, 1.2) + this.acceleration;
  }

  private planifier(): void {
    // L'intensité rejoint doucement sa cible (pas de saut brutal de tempo)
    this.intensite += (this.intensiteCible - this.intensite) * 0.02;
    this.sortie.gain.setTargetAtTime(this.volume(), this.ctx.currentTime, 0.5);
    while (this.prochaineNote < this.ctx.currentTime + 0.12) {
      this.jouerPas(this.pas, this.prochaineNote);
      this.prochaineNote += 60 / this.tempo() / 4;
      this.pas++;
    }
  }

  /** Programme toutes les notes d'une double croche. */
  private jouerPas(pas: number, t: number): void {
    const r = this.intensite;
    const dansMesure = pas % 16;
    const mesure = Math.floor(pas / 16) % 4;
    const accord = ACCORDS[mesure];
    const croche = dansMesure % 2 === 0;
    const temps = dansMesure % 4 === 0;

    // Marimba : arpège en croches (en doubles croches quand c'est très intense)
    if (croche || r > 0.82) {
      const i = croche ? dansMesure / 2 : (dansMesure - 1) / 2 + 4;
      const n = ARPEGE[i % 8];
      const midi = n >= 12 ? accord[0] + 12 : accord[n];
      this.marimba(hz(midi + 12), t, croche ? 0.16 : 0.08);
    }

    // Basse : sur les temps 1 et 3, puis sur chaque temps, puis en octaves
    if (dansMesure === 0 || dansMesure === 8 || (r > 0.15 && temps)) {
      const octave = r > 0.6 && (dansMesure === 4 || dansMesure === 12) ? 12 : 0;
      this.basse(hz(accord[0] - 24 + octave), t, 0.22);
    }

    // Petit shaker dès le début, sur les contretemps
    if (dansMesure % 4 === 2) this.charleston(t, 0.025 + 0.02 * r);

    // Grosse caisse (1 et 3, puis à chaque temps)
    if (r > 0.25 && (dansMesure === 0 || dansMesure === 8 || (r > 0.65 && temps))) this.grosseCaisse(t, 0.5);
    // Claquements de mains sur 2 et 4
    if (r > 0.35 && (dansMesure === 4 || dansMesure === 12)) this.claquement(t, 0.16);
    // Charleston en croches, puis en doubles croches
    if (r > 0.45 && (croche || r > 0.7)) this.charleston(t, croche ? 0.05 : 0.03);

    // Mélodie
    if (r > 0.55 && croche) {
      const note = MELODIE[mesure][dansMesure / 2];
      if (note !== null) this.melodie(hz(note), t, 0.075);
    }
  }

  /* ---------------- Instruments ---------------- */

  private enveloppe(t: number, volume: number, duree: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    g.connect(this.sortie);
    return g;
  }

  private oscillateur(type: OscillatorType, f: number, t: number, duree: number, vers: AudioNode): void {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(vers);
    o.start(t);
    o.stop(t + duree + 0.02);
  }

  /** Note boisée et brillante : fondamentale + harmonique aiguë très courte. */
  private marimba(f: number, t: number, volume: number): void {
    this.oscillateur('sine', f, t, 0.4, this.enveloppe(t, volume, 0.4));
    this.oscillateur('sine', f * 4, t, 0.06, this.enveloppe(t, volume * 0.25, 0.06));
  }

  private basse(f: number, t: number, volume: number): void {
    const filtre = this.ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 700;
    filtre.connect(this.enveloppe(t, volume, 0.32));
    this.oscillateur('triangle', f, t, 0.32, filtre);
  }

  private melodie(f: number, t: number, volume: number): void {
    const filtre = this.ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 2600;
    filtre.connect(this.enveloppe(t, volume, 0.22));
    this.oscillateur('square', f, t, 0.22, filtre);
  }

  private grosseCaisse(t: number, volume: number): void {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    o.connect(this.enveloppe(t, volume, 0.16));
    o.start(t);
    o.stop(t + 0.18);
  }

  private bruitFiltre(t: number, type: BiquadFilterType, f: number, duree: number, volume: number): void {
    const s = this.ctx.createBufferSource();
    s.buffer = this.bruit;
    const filtre = this.ctx.createBiquadFilter();
    filtre.type = type;
    filtre.frequency.value = f;
    s.connect(filtre).connect(this.enveloppe(t, volume, duree));
    s.start(t, Math.random() * 0.5);
    s.stop(t + duree + 0.02);
  }

  private claquement(t: number, volume: number): void {
    this.bruitFiltre(t, 'bandpass', 1600, 0.09, volume);
  }

  private charleston(t: number, volume: number): void {
    this.bruitFiltre(t, 'highpass', 7500, 0.035, volume);
  }
}
