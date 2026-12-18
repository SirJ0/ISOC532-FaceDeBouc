// Petites fonctions utilitaires partagées (hasard, couleurs, bornes).

/** Entier aléatoire entre min et max inclus. */
export function entierAleatoire(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

/** Élément aléatoire d'un tableau. */
export function auHasard<T>(tableau: readonly T[]): T {
  return tableau[Math.floor(Math.random() * tableau.length)];
}

/** Mélange un tableau (Fisher-Yates) et renvoie une copie. */
export function melanger<T>(tableau: readonly T[]): T[] {
  const copie = [...tableau];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

export function borner(valeur: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valeur));
}

/** Tirage pondéré : renvoie la clé choisie selon les poids donnés. */
export function tirerPondere<K extends string>(poids: Record<K, number>): K {
  const entrees = Object.entries(poids) as [K, number][];
  const total = entrees.reduce((s, [, p]) => s + Math.max(0, p), 0);
  let r = Math.random() * total;
  for (const [cle, p] of entrees) {
    r -= Math.max(0, p);
    if (r <= 0) return cle;
  }
  return entrees[entrees.length - 1][0];
}

/** Convertit "#RRGGBB" en composantes [r, g, b]. */
export function hexVersRvb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rvbVersHex(r: number, g: number, b: number): string {
  const h = (v: number) => Math.round(borner(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Mélange deux couleurs hexadécimales (t = 0 → a, t = 1 → b). */
export function melangerCouleurs(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexVersRvb(a);
  const [r2, g2, b2] = hexVersRvb(b);
  return rvbVersHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Assombrit (t > 0) ou éclaircit (t < 0) une couleur. */
export function nuancer(hex: string, t: number): string {
  return t >= 0 ? melangerCouleurs(hex, '#000000', t) : melangerCouleurs(hex, '#ffffff', -t);
}

export function hexVersNombre(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

/** Petit émetteur d'événements typé, sans dépendance. */
export class Emetteur<E extends Record<string, unknown[]>> {
  private ecouteurs: { [K in keyof E]?: ((...args: E[K]) => void)[] } = {};

  on<K extends keyof E>(nom: K, fn: (...args: E[K]) => void): () => void {
    (this.ecouteurs[nom] ??= []).push(fn);
    return () => {
      this.ecouteurs[nom] = this.ecouteurs[nom]?.filter((f) => f !== fn);
    };
  }

  emettre<K extends keyof E>(nom: K, ...args: E[K]): void {
    this.ecouteurs[nom]?.forEach((fn) => fn(...args));
  }
}
