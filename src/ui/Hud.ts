// Les quatre jauges d'influence, affichées en permanence au-dessus du monde.

import { INFOS_THEMES, SEUIL_FIN, THEMES, type Theme } from '../jeu/donnees';
import { partie } from '../jeu/Partie';
import { iconeTheme } from './icones';

export class Hud {
  private lignes = new Map<Theme, { racine: HTMLElement; barre: HTMLElement; valeur: HTMLElement }>();

  constructor(racine: HTMLElement) {
    for (const t of THEMES) {
      const info = INFOS_THEMES[t];
      const el = document.createElement('div');
      el.className = 'jauge';
      el.style.setProperty('--c', info.couleur);
      el.innerHTML = `
        <div class="jauge-titre">${iconeTheme(t)}<span class="jauge-nom"></span><span class="jauge-valeur">0</span><span class="jauge-sur">/${SEUIL_FIN}</span></div>
        <div class="jauge-barre" role="progressbar" aria-valuemin="0" aria-valuemax="${SEUIL_FIN}" aria-valuenow="0"><i></i></div>
        <span class="jauge-precision"></span>`;
      el.querySelector('.jauge-nom')!.textContent = info.nom;
      el.querySelector('.jauge-precision')!.textContent = info.precision;
      el.querySelector('.jauge-barre')!.setAttribute('aria-label', info.nom);
      racine.appendChild(el);
      this.lignes.set(t, {
        racine: el,
        barre: el.querySelector('.jauge-barre i') as HTMLElement,
        valeur: el.querySelector('.jauge-valeur') as HTMLElement,
      });
    }
    partie.jauges.on('change', (t, v, delta) => this.maj(t, v, delta));
  }

  private maj(theme: Theme, valeur: number, delta: number): void {
    const l = this.lignes.get(theme)!;
    l.barre.style.width = `${(valeur / SEUIL_FIN) * 100}%`;
    l.valeur.textContent = String(Math.floor(valeur));
    l.barre.parentElement!.setAttribute('aria-valuenow', String(Math.floor(valeur)));
    l.racine.classList.toggle('critique', valeur >= 0.8 * SEUIL_FIN);
    // Affiche les variations nettes (likes, partages, experts), pas le goutte-à-goutte du temps passé
    if (Math.abs(delta) >= 1) this.flotter(l.racine, delta);
  }

  private flotter(el: HTMLElement, delta: number): void {
    const f = document.createElement('span');
    f.className = `jauge-delta ${delta > 0 ? 'hausse' : 'baisse'}`;
    const valeur = Math.abs(delta).toFixed(Math.abs(delta) < 10 ? 1 : 0).replace('.', ',');
    f.textContent = `${delta > 0 ? '+' : '−'}${valeur}`;
    el.appendChild(f);
    f.addEventListener('animationend', () => f.remove());
  }
}
