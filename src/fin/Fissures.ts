// Fissures de la fin : elles partent des bords de la fenêtre et couvrent toute la page
// (carte, jauges et téléphone compris). Elles sont dessinées en SVG au-dessus de
// #ecran-jeu, si bien qu'elles reculent et pivotent avec l'image pendant le dézoom.

const NS = 'http://www.w3.org/2000/svg';

interface Point {
  x: number;
  y: number;
}

interface Fissure {
  /** Moment (0 à 1 dans la perte de contrôle) où la fissure commence à s'ouvrir. */
  debut: number;
  /** Épaisseur relative (les branches sont plus fines). */
  epaisseur: number;
  /** Fibres blanches, papier crème, vide noir : trois tracés révélés ensemble. */
  traces: SVGPathElement[];
}

/** Chemin en zigzag qui part de `depart` et avance vers `cible` en errant un peu. */
function zigzag(depart: Point, cible: Point, longueur: number, pas: number): Point[] {
  let { x, y } = depart;
  let angle = Math.atan2(cible.y - y, cible.x - x);
  const points = [{ x, y }];
  for (let parcouru = 0; parcouru < longueur; parcouru += pas) {
    angle += (Math.random() - 0.5) * 0.55;
    x += Math.cos(angle) * pas;
    y += Math.sin(angle) * pas;
    points.push({ x: x + (Math.random() - 0.5) * pas * 0.5, y: y + (Math.random() - 0.5) * pas * 0.5 });
  }
  return points;
}

const versChemin = (pts: Point[], dx = 0, dy = 0) =>
  'M' + pts.map((p, i) => `${(p.x + (i % 2 ? dx : -dx * 0.6)).toFixed(1)} ${(p.y + dy).toFixed(1)}`).join('L');

export class Fissures {
  private svg: SVGSVGElement | null = null;
  private fissures: Fissure[] = [];
  private unite = 1;

  /** Prépare les fissures (invisibles) au-dessus de tout le contenu de `hote`. */
  creer(hote: HTMLElement, violence: number): void {
    this.retirer();
    const W = hote.clientWidth;
    const H = hote.clientHeight;
    const diagonale = Math.hypot(W, H);
    this.unite = Math.min(W, H) / 860;

    const svg = document.createElementNS(NS, 'svg');
    svg.classList.add('fissures');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-hidden', 'true');
    this.svg = svg;

    // Départs répartis sur les quatre bords, pour que toute la page finisse fissurée
    const nb = 7 + Math.round(5 * violence);
    for (let i = 0; i < nb; i++) {
      const cote = i % 4;
      const rang = Math.floor(i / 4);
      const parCote = Math.ceil(nb / 4);
      const t = (rang + 0.2 + Math.random() * 0.6) / parCote;
      const depart =
        cote === 0 ? { x: t * W, y: 0 } : cote === 1 ? { x: W, y: t * H } : cote === 2 ? { x: (1 - t) * W, y: H } : { x: 0, y: (1 - t) * H };
      const cible = { x: W * (0.2 + Math.random() * 0.6), y: H * (0.2 + Math.random() * 0.6) };
      const tronc = zigzag(depart, cible, diagonale * (0.45 + Math.random() * 0.4), 22 * this.unite);
      const debut = 0.04 + (i / nb) * 0.5;
      this.ajouter(tronc, debut, 1);
      // Une ou deux branches plus fines partent du tronc
      const nbBranches = 1 + Math.round(Math.random());
      for (let b = 0; b < nbBranches; b++) {
        const j = Math.floor(tronc.length * (0.3 + Math.random() * 0.5));
        const origine = tronc[j];
        const direction = Math.atan2(tronc[j].y - tronc[Math.max(0, j - 3)].y, tronc[j].x - tronc[Math.max(0, j - 3)].x);
        const ecart = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.7);
        const loin = { x: origine.x + Math.cos(direction + ecart) * 500, y: origine.y + Math.sin(direction + ecart) * 500 };
        const branche = zigzag(origine, loin, diagonale * (0.12 + Math.random() * 0.16), 18 * this.unite);
        this.ajouter(branche, debut + (j / tronc.length) * (1 - debut), 0.55);
      }
    }
    hote.appendChild(svg);
  }

  private ajouter(points: Point[], debut: number, epaisseur: number): void {
    const u = this.unite;
    const traces = [
      { d: versChemin(points, 2.5 * u, -2.5 * u), couleur: '#fffaf0' }, // fibres blanches du papier arraché
      { d: versChemin(points, -2 * u, 3 * u), couleur: '#f3ead8' },
      { d: versChemin(points), couleur: '#0d0a08' }, // le vide sous la feuille
    ].map(({ d, couleur }) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('stroke', couleur);
      p.setAttribute('pathLength', '1');
      p.style.strokeDasharray = '1 1';
      p.style.strokeDashoffset = '1';
      this.svg!.appendChild(p);
      return p;
    });
    this.fissures.push({ debut, epaisseur, traces });
  }

  /** Ouvre les fissures selon l'avancée k (0 à 1) de la perte de contrôle. */
  maj(k: number, violence: number): void {
    const u = this.unite;
    for (const f of this.fissures) {
      const avance = Math.min(1, Math.max(0, (k - f.debut) / (1 - f.debut)));
      const largeur = (2.5 + 13 * avance * violence) * f.epaisseur * u;
      const [fibres, papier, vide] = f.traces;
      const decalage = String(1 - avance);
      for (const p of f.traces) {
        p.style.strokeDashoffset = decalage;
        p.style.visibility = avance > 0 ? '' : 'hidden';
      }
      fibres.setAttribute('stroke-width', (largeur + 7 * u).toFixed(1));
      papier.setAttribute('stroke-width', (largeur + 5 * u).toFixed(1));
      vide.setAttribute('stroke-width', largeur.toFixed(1));
    }
  }

  /** Retire les fissures (nouvelle partie). */
  retirer(): void {
    this.svg?.remove();
    this.svg = null;
    this.fissures = [];
  }
}
