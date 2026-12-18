// Épilogue « réel », qui apparaît en fondu après la coupure au noir.
// Le joueur fait défiler les écrans au clic :
// 1) le bilan de sa partie (ce que l'algorithme a fait de son fil, et la règle cachée) ;
// 2) les statistiques sourcées de epilogue.json (Facebook Files, DSA…), texte court ;
// 3) pour finir, « Et toi… », puis « Rejouer ».

import { EPILOGUE, FINALE, INFOS_THEMES, REGLAGES, THEMES, type EcranEpilogue, type ThemeOuNeutre } from '../jeu/donnees';
import { partie } from '../jeu/Partie';

const COULEUR_NEUTRE = '#C9C2B4';

export class Epilogue {
  private ecrans: HTMLElement[] = [];
  private index = 0;
  private piste: HTMLElement;
  private points: HTMLElement;
  private actif = false;

  constructor(
    private racine: HTMLElement,
    private surRejouer: () => void,
  ) {
    this.piste = racine.querySelector('.epi-piste') as HTMLElement;
    this.points = racine.querySelector('.epi-points') as HTMLElement;
    racine.querySelector('.epi-precedent')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.aller(this.index - 1);
    });
    racine.querySelector('.epi-suivant')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.aller(this.index + 1);
    });
    // Un clic n'importe où sur la carte fait avancer (sauf sur un lien ou un bouton)
    this.piste.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('a, button')) return;
      this.aller(this.index + 1);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.actif) return;
      if (['ArrowRight', 'Enter', ' ', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        this.aller(this.index + 1);
      } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        this.aller(this.index - 1);
      }
    });
  }

  /** @param rapide apparition rapide, au bout du zoom final dans le téléphone */
  afficher(rapide = false): void {
    this.racine.classList.toggle('rapide', rapide);
    this.piste.replaceChildren();
    this.ecrans = [this.ecranBilan(), ...EPILOGUE.map((e) => this.ecranSource(e)), this.ecranEtToi()];
    this.ecrans.forEach((el) => this.piste.appendChild(el));
    this.points.innerHTML = this.ecrans.map(() => '<i></i>').join('');
    this.racine.hidden = false;
    this.actif = true;
    requestAnimationFrame(() => this.racine.classList.add('visible'));
    this.aller(0);
  }

  masquer(): void {
    this.actif = false;
    this.racine.classList.remove('visible');
    this.racine.hidden = true;
  }

  private aller(i: number): void {
    if (i < 0 || i >= this.ecrans.length) return;
    this.index = i;
    this.ecrans.forEach((el, k) => {
      el.classList.toggle('courant', k === i);
      el.classList.toggle('passe', k < i);
      el.setAttribute('aria-hidden', String(k !== i));
    });
    [...this.points.children].forEach((p, k) => p.classList.toggle('on', k <= i));
    this.racine.querySelector('.epi-precedent')!.toggleAttribute('disabled', i === 0);
    this.racine.querySelector('.epi-suivant')!.toggleAttribute('hidden', i === this.ecrans.length - 1);
  }

  /* ---------------- Écrans ---------------- */

  private carte(surtitre: string, titre: string): [HTMLElement, HTMLElement] {
    const el = document.createElement('section');
    el.className = 'epi-ecran';
    const corps = document.createElement('div');
    corps.className = 'epi-carte';
    const s = document.createElement('p');
    s.className = 'epi-surtitre';
    s.textContent = surtitre;
    const h = document.createElement('h2');
    h.textContent = titre;
    corps.append(s, h);
    el.appendChild(corps);
    return [el, corps];
  }

  /** Écran 1 : bilan de la partie, généré à partir des statistiques. */
  private ecranBilan(): HTMLElement {
    const st = partie.stats;
    const theme = st.dominanteFinale ?? partie.jauges.dominante();
    const info = INFOS_THEMES[theme];
    const duree = st.ecoule();
    const min = Math.floor(duree / 60);
    const sec = Math.round(duree % 60);
    const dureeTxt = min > 0 ? `${min} min ${String(sec).padStart(2, '0')}` : `${sec} s`;

    const [el, c] = this.carte(`Ta partie · ${dureeTxt}`, `Ton fil s'est refermé sur « ${info.court} »`);

    // Graphique : composition du fil du début à la fin de la partie
    const nb = Math.max(3, Math.min(10, Math.round(duree / 30)));
    const tranches = st.composition(nb);
    // Une tranche sans post (partie très courte) reprend la composition précédente
    tranches.forEach((tr, i) => {
      const vide = Object.values(tr.parts).every((v) => v === 0);
      if (vide && i > 0) tr.parts = { ...tranches[i - 1].parts };
    });
    const ordre: ThemeOuNeutre[] = ['neutre', ...THEMES];
    const couleur = (t: ThemeOuNeutre) => (t === 'neutre' ? COULEUR_NEUTRE : INFOS_THEMES[t].couleur);
    const fig = document.createElement('figure');
    fig.className = 'epi-graphe';
    fig.innerHTML = `
      <div class="epi-barres">${tranches
        .map(
          (tr) =>
            `<div class="epi-barre">${ordre
              .map((t) => (tr.parts[t] > 0 ? `<i style="height:${(tr.parts[t] * 100).toFixed(1)}%;background:${couleur(t)}"></i>` : ''))
              .join('')}</div>`,
        )
        .join('')}</div>
      <div class="epi-axe"><span>début</span><span>fin</span></div>
      <ul class="epi-legende">${ordre
        .map((t) => `<li><i style="background:${couleur(t)}"></i>${t === 'neutre' ? 'Neutre' : INFOS_THEMES[t].court}</li>`)
        .join('')}</ul>`;
    c.appendChild(fig);

    const avant = Math.round(st.partNeutre('debut') * 100);
    const apres = Math.round(st.partNeutre('fin') * 100);
    const p1 = document.createElement('p');
    p1.textContent = `Posts neutres : ${avant} % au début, ${apres} % à la fin.`;
    const p2 = document.createElement('p');
    p2.className = 'epi-regle';
    const { base, facteur, exposant } = REGLAGES.poidsTheme;
    const nombre = (n: number) => String(n).replace('.', ',');
    p2.innerHTML = `La règle cachée : poids d'un thème = <code>${base} + ${nombre(facteur)} × jauge<sup>${nombre(exposant)}</sup></code>`;
    c.append(p1, p2);
    return el;
  }

  /** Écrans sourcés (contenu de epilogue.json). */
  private ecranSource(e: EcranEpilogue): HTMLElement {
    const [el, c] = this.carte(e.surtitre, e.titre);
    if (e.chiffre) {
      const ch = document.createElement('div');
      ch.className = 'epi-chiffre';
      const n = document.createElement('strong');
      n.textContent = e.chiffre;
      const l = document.createElement('span');
      l.textContent = e.legende ?? '';
      ch.append(n, l);
      c.appendChild(ch);
    }
    for (const t of e.texte ?? []) {
      const p = document.createElement('p');
      p.textContent = t;
      c.appendChild(p);
    }
    if (e.liste) {
      const ul = document.createElement('ul');
      ul.className = 'epi-liste';
      for (const t of e.liste) {
        const li = document.createElement('li');
        li.textContent = t;
        ul.appendChild(li);
      }
      // La liste suit le paragraphe d'introduction
      c.insertBefore(ul, c.querySelector('p:last-of-type')?.nextSibling ?? null);
    }
    if (e.chronologie) {
      const ol = document.createElement('ol');
      ol.className = 'epi-chrono';
      for (const etape of e.chronologie) {
        const li = document.createElement('li');
        const d = document.createElement('strong');
        d.textContent = etape.date;
        const t = document.createElement('span');
        t.textContent = etape.texte;
        li.append(d, t);
        ol.appendChild(li);
      }
      // La chronologie s'affiche avant le texte de conclusion
      c.insertBefore(ol, c.querySelector('p:not(.epi-surtitre)'));
    }
    if (e.citation) {
      const q = document.createElement('blockquote');
      q.textContent = e.citation;
      c.appendChild(q);
    }
    const src = document.createElement('div');
    src.className = 'epi-sources';
    const titre = document.createElement('span');
    titre.textContent = e.sources.length > 1 ? 'Sources' : 'Source';
    src.appendChild(titre);
    for (const s of e.sources) {
      const a = document.createElement('a');
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = s.libelle;
      src.appendChild(a);
    }
    c.appendChild(src);
    return el;
  }

  /** Dernier écran : « Et toi… » sur fond noir, puis « Rejouer ». */
  private ecranEtToi(): HTMLElement {
    const el = document.createElement('section');
    el.className = 'epi-ecran epi-et-toi';
    const texte = document.createElement('p');
    texte.className = 'epi-et-toi-texte';
    texte.textContent = FINALE.debut;
    const suite = document.createElement('p');
    suite.className = 'epi-et-toi-suite';
    suite.textContent = FINALE.suite;
    const actions = document.createElement('div');
    actions.className = 'epi-actions';
    const rejouer = document.createElement('button');
    rejouer.type = 'button';
    rejouer.className = 'bouton-papier';
    rejouer.textContent = 'Rejouer';
    // L'épilogue est masqué pendant le fondu au noir de l'introduction (voir main.ts)
    rejouer.addEventListener('click', () => this.surRejouer());
    const revoir = document.createElement('button');
    revoir.type = 'button';
    revoir.className = 'bouton-lien';
    revoir.textContent = 'Revoir les chiffres';
    revoir.addEventListener('click', () => this.aller(0));
    actions.append(rejouer, revoir);
    const note = document.createElement('p');
    note.className = 'epi-note';
    note.textContent = 'Face de bouc est une parodie fictive : comptes, posts et personnages sont inventés. Les chiffres, eux, sont réels et sourcés.';
    el.append(texte, suite, actions, note);
    return el;
  }
}
