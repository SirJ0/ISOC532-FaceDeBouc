// Types du jeu et accès typé aux fichiers de contenu JSON (src/data).
// Les contenus restent dans les JSON : ce fichier ne fait que les décrire.

import themesJson from '../data/themes.json';
import reglagesJson from '../data/reglages.json';
import postsJson from '../data/posts.json';
import expertsJson from '../data/experts.json';
import epilogueJson from '../data/epilogue.json';

/** Les quatre jauges d'influence. */
export type Theme = 'politique' | 'religion' | 'sciences' | 'complotisme';
export type ThemeOuNeutre = Theme | 'neutre';
/** « délirant » : absurde ou hardcore, réservé à la fin de l'enfermement. */
export type Intensite = 'modere' | 'oriente' | 'extreme' | 'delirant';

export const THEMES: Theme[] = ['politique', 'religion', 'sciences', 'complotisme'];
export const INTENSITES: Intensite[] = ['modere', 'oriente', 'extreme', 'delirant'];

export interface InfoTheme {
  nom: string;
  court: string;
  precision: string;
  couleur: string;
  /** 0..1 : intensité de la séquence de fin quand cette jauge l'emporte. */
  violence: number;
}

export type Visuel =
  | { type: 'dessin'; sujet: 'chat' | 'soleil' | 'gateau' | 'ballon' | 'croissant' }
  | { type: 'affiche'; texte: string };

export interface Post {
  id: string;
  theme: ThemeOuNeutre;
  intensite: Intensite;
  auteur: string;
  texte: string;
  visuel?: Visuel;
}

export interface Expert {
  id: string;
  nom: string;
  metier: string;
  jauge: Theme;
  accessoire: 'stethoscope' | 'globe' | 'livre' | 'loupe';
  tenue: string;
  pantalon: string;
  peau: string;
  cheveux: string;
  coiffure: Coiffure;
  repliques: { faible: string[]; moyenne: string[]; forte: string[] };
}

export type Coiffure = 'court' | 'long' | 'chignon' | 'casquette' | 'chauve' | 'boucles';

export interface Source {
  libelle: string;
  url: string;
}

export interface EcranEpilogue {
  id: string;
  surtitre: string;
  titre: string;
  chiffre?: string;
  legende?: string;
  texte?: string[];
  citation?: string;
  liste?: string[];
  chronologie?: { date: string; texte: string }[];
  sources: Source[];
}

export const INFOS_THEMES = themesJson as Record<Theme, InfoTheme>;
export const REGLAGES = reglagesJson;
/** Valeur qu'une jauge doit atteindre pour déclencher la fin (et maximum des jauges). */
export const SEUIL_FIN: number = reglagesJson.seuilFin;
export const POSTS = postsJson.posts as Post[];
export const POSTS_JOUEUR = postsJson.postsJoueur as unknown as Record<Theme, string[]>;
export const EXPERTS = expertsJson.experts as Expert[];
/** Part du seuil de fin à partir de laquelle Camille répond sèchement aux experts. */
export const SEUIL_REPLIQUE: number = expertsJson.seuilReplique;
export const REPLIQUES_JOUEUR: string[] = expertsJson.repliquesJoueur;
export const EPILOGUE = epilogueJson.ecrans as EcranEpilogue[];
export const PROBLEMATIQUE: string = epilogueJson.problematique;
/** Phrase du dernier écran : « Et toi… » puis sa suite. */
export const FINALE: { debut: string; suite: string } = epilogueJson.finale;

/** Couleur neutre du personnage joueur au début de la partie. */
export const COULEUR_JOUEUR = '#34C38F';
