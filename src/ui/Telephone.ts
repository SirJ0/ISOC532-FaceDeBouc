// Le téléphone du joueur et son fil « Face de bouc » (HTML/CSS).
// Il est rangé par défaut : on le sort en cliquant sur Camille (ou avec T).
// L'algorithme choisit les posts, mais c'est le joueur qui fait avancer le fil :
// rien ne défile tout seul. Il ne peut que liker, partager ou passer.
// Laisser un post à l'écran (téléphone sorti) nourrit déjà sa jauge.
// Téléphone rangé, le fil est figé : seules des notifications s'accumulent.

import { INFOS_THEMES, POSTS_JOUEUR, REGLAGES, type Intensite, type Post, type Theme } from '../jeu/donnees';
import { partie } from '../jeu/Partie';
import type { Action } from '../jeu/Statistiques';
import { auHasard, entierAleatoire } from '../jeu/outils';
import { iconeTheme } from './icones';

type ActionJoueur = 'like' | 'partage' | 'passe';

interface PostAffiche {
  post: Post;
  el: HTMLElement;
  gainTemps: number;
}

const MAX_POSTS_DOM = 14;

/** Dessins simples pour les posts neutres (SVG statique). */
const DESSINS: Record<string, string> = {
  chat: `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="80" fill="#FCE9C8"/><ellipse cx="62" cy="58" rx="34" ry="16" fill="#E0A458"/><circle cx="40" cy="44" r="16" fill="#E0A458"/><path d="M28 34 L30 20 L39 31 Z M44 31 L52 20 L53 35 Z" fill="#E0A458"/><path d="M33 45 q3 3 6 0 M43 45 q3 3 6 0" stroke="#3a2a1e" stroke-width="2" fill="none"/><path d="M95 58 q16 -4 10 -20" stroke="#E0A458" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`,
  soleil: `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="80" fill="#FFD9A0"/><rect y="52" width="120" height="28" fill="#F49E6B"/><circle cx="60" cy="52" r="22" fill="#FFF3C4"/><path d="M0 60 q30 -6 60 0 t60 0 V80 H0 Z" fill="#E9785A"/></svg>`,
  gateau: `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="80" fill="#F8D7E3"/><rect x="34" y="40" width="52" height="28" rx="4" fill="#C9785C"/><rect x="34" y="40" width="52" height="9" rx="4" fill="#FFF7EE"/><rect x="58" y="24" width="4" height="16" fill="#7FB3D5"/><path d="M60 16 q4 5 0 8 q-4 -3 0 -8" fill="#F2C14E"/></svg>`,
  ballon: `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="80" fill="#BFE3B4"/><path d="M0 60 H120" stroke="#fff" stroke-width="3"/><circle cx="60" cy="40" r="20" fill="#fff" stroke="#333" stroke-width="2"/><path d="M60 30 l8 6 -3 9 h-10 l-3 -9 z" fill="#333"/></svg>`,
  croissant: `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="80" fill="#F6E3C5"/><path d="M22 52 C26 30 46 22 60 22 C74 22 94 30 98 52 C90 46 80 43 72 44 L60 40 L48 44 C40 43 30 46 22 52 Z" fill="#D9963F" stroke="#A8642A" stroke-width="2" stroke-linejoin="round"/><path d="M40 27 L46 45 M60 22 V40 M80 27 L74 45" stroke="#A8642A" stroke-width="2.5" stroke-linecap="round"/><path d="M30 46 q10 -14 30 -18" stroke="#F2C27B" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
};

const COULEURS_AVATAR = ['#E07A5F', '#3D8EB9', '#81B29A', '#F2CC8F', '#9C89B8', '#F28482', '#6D9DC5', '#B5838D'];

export class Telephone {
  private racine: HTMLElement;
  private fil: HTMLElement;
  private compteurReactions: HTMLElement;
  private toast: HTMLElement;
  private heure: HTMLElement;
  private courant: PostAffiche | null = null;
  private reactions = 0;
  private gainEnAttente = 0;
  private panique: { theme: Theme; ecoule: number; prochain: number; rapide: boolean; index: number } | null = null;
  private arrete = true;
  /** Téléphone sorti (visible) ou rangé. */
  ouvert = false;
  private notifications = 0;
  private prochaineNotification = 6;

  constructor(racine: HTMLElement) {
    this.racine = racine;
    this.fil = racine.querySelector('#fil') as HTMLElement;
    this.compteurReactions = racine.querySelector('#reactions') as HTMLElement;
    this.toast = racine.querySelector('#toast') as HTMLElement;
    this.heure = racine.querySelector('#heure') as HTMLElement;

    // Boutons d'action (délégation d'événements)
    this.fil.addEventListener('click', (e) => {
      const bouton = (e.target as HTMLElement).closest('button[data-action]') as HTMLButtonElement | null;
      if (!bouton) return;
      bouton.blur(); // évite qu'Espace (touche « parler ») ne reclique sur le bouton
      this.agir(bouton.dataset.action as ActionJoueur);
    });

    racine.querySelector('.tel-fermer')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.fermer();
    });
    partie.on('tick', (dt) => this.tick(dt));
    partie.on('basculerTelephone', () => this.basculer());
    this.majHeure();
    window.setInterval(() => this.majHeure(), 20_000);
  }

  private majHeure(): void {
    const d = new Date();
    this.heure.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /** Début de partie : téléphone rangé, le premier post attend qu'on l'ouvre. */
  demarrer(): void {
    this.arrete = false;
    this.notifications = 0;
    this.prochaineNotification = 3;
  }

  /* ---------------- Sortir / ranger le téléphone ---------------- */

  basculer(): void {
    if (this.ouvert) this.fermer();
    else this.ouvrir();
  }

  ouvrir(force = false): void {
    if (this.ouvert) return;
    if (!force && (this.arrete || partie.etat !== 'jeu')) return;
    this.ouvert = true;
    this.racine.classList.add('ouvert');
    this.notifications = 0;
    partie.emettre('notifications', 0);
    partie.emettre('telephone', true);
    partie.son.papier();
    if (!force && !this.courant) this.pousser();
  }

  fermer(): void {
    if (!this.ouvert || this.panique) return;
    this.verserGainEnAttente();
    this.ouvert = false;
    this.racine.classList.remove('ouvert');
    this.prochaineNotification = REGLAGES.notifications.min;
    partie.emettre('telephone', false);
    partie.son.papier();
  }

  private verserGainEnAttente(): void {
    if (this.courant && this.gainEnAttente > 0 && this.courant.post.theme !== 'neutre') {
      partie.jauges.ajouter(this.courant.post.theme, this.gainEnAttente);
    }
    this.gainEnAttente = 0;
  }

  /** L'algorithme choisit et pousse le post suivant en haut du fil. */
  private pousser(): void {
    if (this.arrete) return;
    const post = partie.algorithme.prochainPost();
    partie.stats.noterAffichage(post.theme, post.intensite);
    this.desactiverCourant();
    const el = this.creerCarte(post, true);
    this.insererEnHaut(el);
    this.courant = { post, el, gainTemps: 0 };
    partie.son.nouveauPost();
  }

  private insererEnHaut(el: HTMLElement): void {
    this.fil.prepend(el);
    while (this.fil.children.length > MAX_POSTS_DOM) this.fil.lastElementChild!.remove();
    this.fil.scrollTop = 0;
  }

  private desactiverCourant(etiquette?: string): void {
    if (!this.courant) return;
    const el = this.courant.el;
    el.classList.remove('actif');
    el.querySelector('.actions')?.remove();
    if (etiquette) {
      const m = document.createElement('p');
      m.className = 'trace';
      m.textContent = etiquette;
      el.appendChild(m);
    }
    this.courant = null;
  }

  /** Appelé à chaque image par la scène. */
  private tick(dt: number): void {
    if (this.panique) {
      this.tickPanique(dt);
      return;
    }
    if (this.arrete || partie.etat !== 'jeu') return;

    // Téléphone rangé : le fil ne bouge pas, mais les notifications s'accumulent
    if (!this.ouvert) {
      this.prochaineNotification -= dt;
      if (this.prochaineNotification <= 0) {
        const { min, max } = REGLAGES.notifications;
        this.prochaineNotification = min + Math.random() * (max - min);
        this.notifications = Math.min(99, this.notifications + 1);
        partie.emettre('notifications', this.notifications);
        partie.son.vibration();
      }
      return;
    }
    if (!this.courant) return;
    const c = this.courant;

    // Temps passé sur un post à thème = engagement, donc la jauge monte
    if (c.post.theme !== 'neutre') {
      const g = REGLAGES.gains;
      const pression = 1 + (partie.stats.ecoule() / 60) * REGLAGES.pression.parMinute;
      const gain = dt * g.tempsParSeconde * g.multiplicateurTemps[c.post.intensite] * pression;
      const reste = g.plafondTempsParPost - c.gainTemps;
      const applique = Math.max(0, Math.min(gain, reste));
      c.gainTemps += applique;
      this.gainEnAttente += applique;
      if (this.gainEnAttente >= 0.2) {
        partie.jauges.ajouter(c.post.theme, this.gainEnAttente);
        this.gainEnAttente = 0;
      }
    }
  }

  /** Action du joueur sur le post courant. */
  agir(action: ActionJoueur): void {
    if (this.arrete || partie.etat !== 'jeu' || !this.ouvert || !this.courant) return;
    const { post } = this.courant;
    partie.stats.noterAction(action as Action);
    this.verserGainEnAttente();

    if (action === 'like') {
      if (post.theme !== 'neutre') partie.jauges.ajouter(post.theme, REGLAGES.gains.like[post.intensite]);
      partie.son.pop();
      this.desactiverCourant("Tu as aimé");
    } else if (action === 'partage') {
      if (post.theme !== 'neutre') partie.jauges.ajouter(post.theme, REGLAGES.gains.partage[post.intensite]);
      partie.son.partage();
      this.desactiverCourant('Tu as partagé');
      this.programmerReactions(post.intensite);
    } else {
      partie.son.tic();
      this.desactiverCourant();
    }
    window.setTimeout(() => this.pousser(), action === 'passe' ? 120 : 260);
  }

  /** Après un partage, tes contacts réagissent (plus le post est extrême, plus ça réagit). */
  private programmerReactions(intensite: Intensite): void {
    const [min, max] = REGLAGES.reactionsPartage[intensite];
    const n = entierAleatoire(min, max);
    window.setTimeout(() => {
      if (this.arrete) return;
      this.reactions += n;
      partie.stats.reactionsRecues = this.reactions;
      this.compteurReactions.textContent = String(this.reactions);
      this.compteurReactions.classList.remove('vibre');
      void this.compteurReactions.offsetWidth;
      this.compteurReactions.classList.add('vibre');
      this.afficherToast(`${n} personne${n > 1 ? 's ont' : ' a'} réagi à ton partage`);
      partie.son.notification();
    }, 1400 + Math.random() * 1200);
  }

  private afficherToast(texte: string): void {
    this.toast.textContent = texte;
    this.toast.classList.remove('visible');
    void this.toast.offsetWidth;
    this.toast.classList.add('visible');
  }

  /* ---------------- Fin de partie ---------------- */

  /** Perte de contrôle : le téléphone sort tout seul, le personnage publie, le fil s'emballe. */
  modePanique(theme: Theme): void {
    this.arrete = true;
    this.ouvrir(true);
    this.desactiverCourant();
    this.panique = { theme, ecoule: 0, prochain: 0, rapide: true, index: 0 };
  }

  /** Pendant le dézoom final : le fil continue, plus lentement. */
  ralentir(): void {
    if (this.panique) this.panique.rapide = false;
  }

  private tickPanique(dt: number): void {
    const p = this.panique!;
    p.ecoule += dt;
    p.prochain -= dt;
    if (p.prochain > 0) return;
    // Intervalle : de 0,9 s à 0,12 s pendant la perte de contrôle, puis 1,4 s
    p.prochain = p.rapide ? Math.max(0.12, 0.9 - p.ecoule * 0.085) : 1.4;
    const textes = POSTS_JOUEUR[p.theme];
    let post: Post;
    if (p.index % 3 !== 2) {
      post = { id: `toi-${p.index}`, theme: p.theme, intensite: 'delirant', auteur: 'Camille (toi)', texte: textes[p.index % textes.length] };
    } else {
      post = partie.algorithme.prochainPost();
    }
    p.index++;
    const el = this.creerCarte(post, false);
    if (post.auteur.startsWith('Camille')) el.classList.add('du-joueur');
    this.insererEnHaut(el);
  }

  arreter(): void {
    this.arrete = true;
    this.panique = null;
  }

  reinitialiser(): void {
    this.arreter();
    this.ouvert = false;
    this.racine.classList.remove('ouvert');
    this.notifications = 0;
    partie.emettre('notifications', 0);
    partie.emettre('telephone', false);
    this.courant = null;
    this.gainEnAttente = 0;
    this.reactions = 0;
    this.compteurReactions.textContent = '0';
    this.fil.replaceChildren();
  }

  /* ---------------- Construction d'une carte de post ---------------- */

  private creerCarte(post: Post, actif: boolean): HTMLElement {
    const el = document.createElement('article');
    el.className = `post${actif ? ' actif' : ''}${post.intensite === 'delirant' ? ' delirant' : ''}`;

    const entete = document.createElement('header');
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = initiales(post.auteur);
    avatar.style.background = post.auteur.startsWith('Camille') ? '#34C38F' : COULEURS_AVATAR[hachage(post.auteur) % COULEURS_AVATAR.length];
    const qui = document.createElement('div');
    const nom = document.createElement('strong');
    nom.textContent = post.auteur;
    const quand = document.createElement('span');
    quand.textContent = auHasard(["à l'instant", 'il y a 2 min', 'il y a 5 min', 'il y a 12 min', 'il y a 1 h']) + ' · Public';
    qui.append(nom, quand);
    entete.append(avatar, qui);
    // Icône de la catégorie du post (les posts neutres n'en ont pas)
    if (post.theme !== 'neutre') {
      const cat = document.createElement('span');
      cat.className = 'post-cat';
      cat.title = INFOS_THEMES[post.theme].nom;
      cat.setAttribute('role', 'img');
      cat.setAttribute('aria-label', INFOS_THEMES[post.theme].nom);
      cat.innerHTML = iconeTheme(post.theme);
      entete.appendChild(cat);
    }

    const texte = document.createElement('p');
    texte.className = 'texte';
    texte.textContent = post.texte;
    el.append(entete, texte);

    if (post.visuel?.type === 'dessin') {
      const v = document.createElement('div');
      v.className = 'visuel dessin';
      v.innerHTML = DESSINS[post.visuel.sujet] ?? '';
      el.appendChild(v);
    } else if (post.visuel?.type === 'affiche') {
      const v = document.createElement('div');
      v.className = 'visuel affiche';
      v.textContent = post.visuel.texte;
      el.appendChild(v);
    }

    const compteurs = document.createElement('footer');
    compteurs.className = 'compteurs';
    const [likes, partages] = chiffresViraux(post.intensite, post.theme === 'neutre');
    compteurs.textContent = `${formater(likes)} réactions · ${formater(partages)} partages`;
    el.appendChild(compteurs);

    if (actif) {
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.innerHTML = `
        <button type="button" data-action="like" title="J'aime (touche 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zm2 9h8.2a2 2 0 0 0 2-1.6l1.2-6A2 2 0 0 0 18.4 10H14l.7-3.6A1.8 1.8 0 0 0 13 4.3L9 10z"/></svg>J'aime</button>
        <button type="button" data-action="partage" title="Partager (touche 2)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l7 7-7 7v-4c-5 0-8 1.5-10 5 .5-5.5 3.5-10 10-11z"/></svg>Partager</button>
        <button type="button" data-action="passe" title="Passer (touche 3)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v13m0 0l-5-5m5 5l5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Passer</button>`;
      el.append(actions);
    }
    return el;
  }
}

function initiales(nom: string): string {
  const mots = nom.replace(/[()]/g, '').split(/\s+/).filter((m) => /^[A-Za-zÀ-ÿ]/.test(m));
  return (mots[0]?.[0] ?? '?').toUpperCase() + (mots[1]?.[0] ?? '').toUpperCase();
}

function hachage(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Plus un post est extrême, plus il « fait le buzz ». */
function chiffresViraux(intensite: Intensite, neutre: boolean): [number, number] {
  if (neutre) return [entierAleatoire(4, 60), entierAleatoire(0, 6)];
  if (intensite === 'modere') return [entierAleatoire(10, 90), entierAleatoire(1, 12)];
  if (intensite === 'oriente') return [entierAleatoire(150, 950), entierAleatoire(40, 300)];
  if (intensite === 'extreme') return [entierAleatoire(1800, 15000), entierAleatoire(600, 5200)];
  return [entierAleatoire(40000, 480000), entierAleatoire(9000, 120000)];
}

function formater(n: number): string {
  if (n < 1000) return String(n);
  if (n >= 100000) return `${Math.round(n / 1000)} k`;
  return `${(n / 1000).toFixed(1).replace('.', ',').replace(',0', '')} k`;
}
