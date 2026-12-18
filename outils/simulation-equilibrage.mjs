// Simulation d'équilibrage, hors navigateur : combien de temps faut-il pour
// qu'une jauge atteigne le seuil de fin, selon la façon de jouer ?
// Le fil ne défile que quand le joueur agit, téléphone sorti.
// Lit src/data/reglages.json et reproduit les formules du jeu
// (Algorithme.ts et Telephone.ts). Lancer : npm run equilibrage

import fs from 'node:fs';

const R = JSON.parse(fs.readFileSync(new URL('../src/data/reglages.json', import.meta.url)));
const THEMES = ['politique', 'religion', 'sciences', 'complotisme'];

function tirer(poids) {
  const entrees = Object.entries(poids);
  let r = Math.random() * entrees.reduce((s, [, p]) => s + p, 0);
  for (const [cle, p] of entrees) {
    r -= p;
    if (r <= 0) return cle;
  }
  return entrees.at(-1)[0];
}

const SEUIL = R.seuilFin;

/** Joue une partie simulée ; renvoie la durée (s) avant qu'une jauge atteigne le seuil. */
function partie(strategie) {
  const g = { politique: 0, religion: 0, sciences: 0, complotisme: 0 };
  const max = () => Math.max(...THEMES.map((t) => g[t]));
  let t = 0;
  let prochainExpert = 0;
  const historique = [];
  while (t < 1800) {
    // Téléphone rangé une partie du temps : le temps passe, rien ne monte
    if (strategie === 'mixte + balades' && Math.random() < 0.15) {
      t += 8;
      continue;
    }
    // L'algorithme choisit le thème puis l'intensité
    const m = max();
    const P = R.poidsTheme;
    const poids = { neutre: R.poidsNeutre.base * (1 - R.poidsNeutre.attenuation * (m / SEUIL)) };
    for (const th of THEMES) {
      poids[th] = P.base + P.facteur * Math.pow(g[th], P.exposant);
      for (const h of historique.slice(-2)) if (h === th) poids[th] *= P.repetition;
    }
    const theme = tirer(poids);
    historique.push(theme);
    let intensite = 'modere';
    if (theme !== 'neutre') {
      const r = g[theme] / SEUIL;
      const d = Math.max(0, r - 0.45);
      intensite = tirer({ modere: (1 - r) ** 2, oriente: 2 * r * (1 - r) + 0.1, extreme: r * r, delirant: 4 * d * d });
    }
    // Le joueur réagit (le fil n'avance que s'il agit)
    let duree;
    let action;
    if (strategie === 'passe tout') [duree, action] = [1.6, 'passe'];
    else if (strategie === 'aime tout') [duree, action] = [2.5, 'like'];
    else {
      const r = Math.random();
      duree = 3;
      action = r < 0.35 ? 'like' : r < 0.45 ? 'partage' : 'passe';
    }
    if (theme !== 'neutre') {
      const pression = 1 + (t / 60) * R.pression.parMinute;
      const gainTemps = Math.min(R.gains.plafondTempsParPost, duree * R.gains.tempsParSeconde * R.gains.multiplicateurTemps[intensite] * pression);
      g[theme] = Math.min(SEUIL, g[theme] + gainTemps);
      if (action === 'like') g[theme] = Math.min(SEUIL, g[theme] + R.gains.like[intensite]);
      if (action === 'partage') g[theme] = Math.min(SEUIL, g[theme] + R.gains.partage[intensite]);
    }
    t += duree + 0.3;
    // Variante : le joueur va voir un expert toutes les 35 s
    if (strategie === 'mixte + experts' && t > prochainExpert) {
      prochainExpert = t + 35;
      const d = THEMES.reduce((a, b) => (g[b] > g[a] ? b : a));
      g[d] = Math.max(0, g[d] - R.experts.effetDeBase * (1 - g[d] / SEUIL) ** 2);
      t += 6;
    }
    if (max() >= SEUIL) return t;
  }
  return Infinity;
}

console.log('Durée avant la fin (300 parties simulées par stratégie)\n');
console.log(`Seuil de fin : ${SEUIL} points\n`);
for (const strategie of ['aime tout', 'mixte', 'mixte + balades', 'mixte + experts']) {
  const durees = Array.from({ length: 300 }, () => partie(strategie)).sort((a, b) => a - b);
  const min = (i) => (durees[i] / 60).toFixed(1).replace('.', ',');
  console.log(`${strategie.padEnd(16)} médiane ${min(150)} min   (10 % : ${min(30)} min, 90 % : ${min(270)} min)`);
}
