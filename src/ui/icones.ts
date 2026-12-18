// Icônes des quatre catégories, en SVG, reprises des pastilles des experts :
//   politique → globe, religion → livre, sciences → croix médicale, complotisme → loupe.
// Utilisées sur les étiquettes des jauges et sur les posts du fil.

import { INFOS_THEMES, type Theme } from '../jeu/donnees';

/** Tracés blancs dessinés dans un repère 24 × 24, par-dessus un disque de la couleur du thème. */
const TRACES: Record<Theme, string> = {
  politique:
    '<circle cx="12" cy="12" r="6.2"/><path d="M5.8 12h12.4"/><ellipse cx="12" cy="12" rx="2.8" ry="6.2"/>',
  religion:
    '<path d="M12 7.6v9.6M12 7.6c-1.8-1.2-4-1.5-6-.9v9.4c2-.6 4.2-.3 6 .9 1.8-1.2 4-1.5 6-.9V6.7c-2-.6-4.2-.3-6 .9z"/>',
  sciences: '<path d="M12 6.5v11M6.5 12h11" stroke-width="3.4"/>',
  complotisme: '<circle cx="10.6" cy="10.6" r="4.4"/><path d="M13.9 13.9l3.6 3.6" stroke-width="2.6"/>',
};

/** Renvoie le code SVG de l'icône d'une catégorie (texte fixe, sans donnée extérieure). */
export function iconeTheme(theme: Theme, classe = 'icone-theme'): string {
  const couleur = INFOS_THEMES[theme].couleur;
  return `<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${couleur}"/><g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TRACES[theme]}</g></svg>`;
}
