// Point d'entrée : crée le jeu Phaser, l'interface HTML (jauges, téléphone,
// épilogue) et relie le tout à l'état de la partie.

import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';

import Phaser from 'phaser';
import { MONDE, SceneMonde } from './scenes/SceneMonde';
import { partie } from './jeu/Partie';
import { PROBLEMATIQUE, REGLAGES, SEUIL_FIN, THEMES } from './jeu/donnees';
import { auHasard } from './jeu/outils';
import { Hud } from './ui/Hud';
import { Telephone } from './ui/Telephone';
import { Epilogue } from './ui/Epilogue';
import { SequenceFin } from './fin/SequenceFin';
import { ajouterMain } from './ui/Main';
import { couleurJoueur } from './art/Textures';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

new Hud($('hud'));
// Une main tient le téléphone du jeu, et celui de la fin
ajouterMain($('telephone'));
ajouterMain($('final-corps'));
// La manche de la main prend la couleur du sweat de Camille
partie.on('apparence', (stade, theme) => {
  for (const id of ['telephone', 'final-corps']) $(id).style.setProperty('--manche', couleurJoueur(stade, theme));
});
const telephone = new Telephone($('telephone'));
const epilogue = new Epilogue($('epilogue'), rejouer);
let jeu: Phaser.Game;
const scene = () => jeu.scene.getScene('Monde') as SceneMonde;
const fin = new SequenceFin(scene, telephone, epilogue, (fige) => {
  jeu.scale.resizeInterval = fige ? Number.MAX_SAFE_INTEGER : 500;
  if (!fige) jeu.scale.refresh();
});
let introVue = false;

/* ---------------- Démarrage de Phaser ---------------- */

async function chargerPolices(): Promise<void> {
  // Les textes Phaser (bulles) ont besoin que la police soit prête avant d'être dessinés
  const polices = ['400 20px Fredoka', '600 20px Fredoka', '700 20px Fredoka'].map((p) => document.fonts.load(p));
  await Promise.race([Promise.all(polices), new Promise((r) => setTimeout(r, 2500))]);
}

async function initialiser(): Promise<void> {
  await chargerPolices();
  jeu = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'hote-canvas',
    width: MONDE.largeur,
    height: MONDE.hauteur,
    backgroundColor: '#CDB28A',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [SceneMonde],
    audio: { noAudio: true }, // le son est géré à part, en Web Audio (src/audio/Son.ts)
    // Temps réel, même si la machine affiche peu d'images par seconde :
    // les bulles, minuteries et jauges gardent la même durée partout.
    fps: { smoothStep: false },
    banner: false,
  });
  jeu.events.once(Phaser.Core.Events.READY, () => {
    const bouton = $<HTMLButtonElement>('bouton-jouer');
    bouton.disabled = false;
    bouton.textContent = 'Commencer';
    bouton.focus();
  });
}

/* ---------------- Déroulé d'une partie ---------------- */

function commencer(): void {
  partie.son.demarrer(); // doit être appelé pendant le clic
  void introduction(() => {
    $('ecran-titre').hidden = true;
  });
}

const pause = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Attend `ms` millisecondes, ou moins si le joueur clique ou appuie sur une touche. */
function attendreOuPasser(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const fin = () => {
      window.clearTimeout(minuterie);
      window.removeEventListener('keydown', fin);
      $('rideau').removeEventListener('click', fin);
      resolve();
    };
    const minuterie = window.setTimeout(fin, ms);
    window.addEventListener('keydown', fin);
    $('rideau').addEventListener('click', fin);
  });
}

/**
 * Introduction : fondu au noir, la problématique apparaît,
 * nouveau fondu au noir, puis le jeu commence.
 * @param pendantLeNoir ce qu'il faut faire une fois l'écran noir (masquer l'écran titre…)
 */
async function introduction(pendantLeNoir: () => void): Promise<void> {
  const rideau = $('rideau');
  const texte = $('rideau-texte');
  texte.textContent = PROBLEMATIQUE;
  texte.classList.remove('visible');
  rideau.hidden = false;
  await pause(30);
  rideau.classList.add('visible'); // 1. fondu au noir
  await pause(950);
  pendantLeNoir();
  texte.classList.add('visible'); // 2. la problématique (un clic ou une touche permet de passer)
  await pause(500);
  await attendreOuPasser(5500);
  texte.classList.remove('visible'); // 3. retour au noir
  await pause(1100);
  lancerPartie(); // 4. le jeu commence, derrière le rideau qui s'ouvre
  rideau.classList.remove('visible');
  await pause(950);
  rideau.hidden = true;
}

function lancerPartie(): void {
  partie.stats.demarrer();
  partie.changerEtat('jeu');
  partie.son.lancerMusique();
  partie.son.majAmbiance(partie.jauges.ratioMax());
  telephone.demarrer();
  scene().direBonjour();
  if (!introVue) {
    introVue = true;
    $('carte-intro').hidden = false;
    window.setTimeout(() => ($('carte-intro').hidden = true), 22_000);
  }
}

function rejouer(): void {
  // On repasse par l'introduction ; tout est remis à zéro pendant le noir
  void introduction(() => {
    epilogue.masquer();
    fin.reinitialiser();
    telephone.reinitialiser();
    partie.reinitialiser();
    partie.changerEtat('titre');
    scene().scene.restart();
    appliquerDesaturation();
  });
}

/* ---------------- Effets des jauges ---------------- */

/** Le monde se désature à mesure que la jauge la plus haute monte. */
function appliquerDesaturation(): void {
  const canvas = document.querySelector('#hote-canvas canvas') as HTMLCanvasElement | null;
  if (!canvas || partie.etat === 'fin') return;
  const r = partie.jauges.ratioMax();
  canvas.style.filter = `saturate(${(1 - REGLAGES.apparence.desaturationMax * r).toFixed(3)})`;
}

partie.jauges.on('change', () => {
  appliquerDesaturation();
  partie.son.majAmbiance(partie.jauges.ratioMax());
});
partie.jauges.on('pleine', (theme) => {
  $('carte-intro').hidden = true;
  $('voile-pause').hidden = true;
  void fin.lancer(theme);
});

/* ---------------- Pause et son ---------------- */

function basculerPause(): void {
  if (partie.etat === 'jeu') {
    partie.changerEtat('pause');
    jeu.scene.pause('Monde');
    partie.son.suspendre(true);
    $('voile-pause').hidden = false;
  } else if (partie.etat === 'pause') {
    partie.changerEtat('jeu');
    jeu.scene.resume('Monde');
    partie.son.suspendre(false);
    $('voile-pause').hidden = true;
  }
}

function basculerSon(): void {
  const muet = partie.son.basculerMuet();
  const b = $('bouton-son');
  b.setAttribute('aria-pressed', String(muet));
  b.title = muet ? 'Remettre le son (M)' : 'Couper le son (M)';
}

/* ---------------- Clavier et boutons ---------------- */

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const code = e.code;
  if (partie.etat === 'jeu') {
    if (code === 'KeyT') telephone.basculer();
    else if (code === 'Digit1' || code === 'Numpad1') telephone.agir('like');
    else if (code === 'Digit2' || code === 'Numpad2') telephone.agir('partage');
    else if (code === 'Digit3' || code === 'Numpad3') telephone.agir('passe');
    // Mode démonstration (pour une présentation) : Maj + F accélère l'enfermement
    else if (code === 'KeyF' && e.shiftKey) {
      const theme = partie.jauges.max() > 0 ? partie.jauges.dominante() : auHasard(THEMES);
      partie.jauges.ajouter(theme, Math.round(SEUIL_FIN * 0.16));
    }
  }
  if (code === 'Escape' || code === 'KeyP') basculerPause();
  if (code === 'KeyM') basculerSon();
});

$('bouton-jouer').addEventListener('click', commencer);
$('bouton-son').addEventListener('click', (e) => {
  (e.currentTarget as HTMLElement).blur();
  basculerSon();
});
$('fermer-intro').addEventListener('click', (e) => {
  (e.currentTarget as HTMLElement).blur();
  $('carte-intro').hidden = true;
});

// Accès de débogage depuis la console du navigateur (ex. faceDeBouc.partie.jauges)
Object.assign(window, { faceDeBouc: { partie, scene } });

void initialiser();
