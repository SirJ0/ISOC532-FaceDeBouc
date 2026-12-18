// Génération procédurale de tous les visuels « papier découpé » (Canvas 2D).
// Aucun fichier image : chaque personnage et chaque élément de décor est dessiné
// ici, avec un contour blanc épais (le bord de la découpe) et un grain de papier.
// Les canvas produits sont ensuite enregistrés comme textures Phaser.

import type { Coiffure } from '../jeu/donnees';
import { nuancer } from '../jeu/outils';

/* ------------------------------------------------------------------ */
/* Outils communs                                                      */
/* ------------------------------------------------------------------ */

export function creerCanvas(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(l);
  c.height = Math.ceil(h);
  return [c, c.getContext('2d')!];
}

let motifGrain: HTMLCanvasElement | null = null;

/** Petit carré de bruit, répété comme motif pour imiter la fibre du papier. */
function grainSource(): HTMLCanvasElement {
  if (motifGrain) return motifGrain;
  const [c, ctx] = creerCanvas(96, 96);
  const img = ctx.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const clair = Math.random() < 0.5;
    const v = clair ? 255 : 0;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * (clair ? 34 : 26);
  }
  ctx.putImageData(img, 0, 0);
  // Quelques fibres
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#000';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    const x = Math.random() * 96;
    const y = Math.random() * 96;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.random() * 16 - 8, y + Math.random() * 16 - 8, x + Math.random() * 24 - 12, y + Math.random() * 24 - 12);
    ctx.stroke();
  }
  motifGrain = c;
  return c;
}

/** Applique le grain de papier uniquement sur les pixels déjà dessinés. */
export function appliquerGrain(ctx: CanvasRenderingContext2D, force = 1): void {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = force;
  ctx.fillStyle = ctx.createPattern(grainSource(), 'repeat')!;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Une pièce de papier : un tracé et sa couleur. */
interface Piece {
  chemin: Path2D;
  couleur: string;
  /** Épaisseur de trait pour les pièces « linéaires » (bras, tuyaux). */
  trait?: number;
}

/**
 * Dessine une liste de pièces comme une seule découpe :
 * 1) toutes les pièces en blanc, élargies → le contour blanc commun ;
 * 2) les pièces en couleur par-dessus.
 */
function decouper(ctx: CanvasRenderingContext2D, pieces: Piece[], contour: number, bordSombre: boolean | string = false): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (typeof bordSombre === 'string') {
    // Contour épais coloré (Camille) : liseré sombre, puis bande de couleur, puis blanc
    ctx.strokeStyle = 'rgba(40,30,20,0.6)';
    for (const p of pieces) {
      ctx.lineWidth = (p.trait ?? 0) + contour * 2 + 14;
      ctx.stroke(p.chemin);
    }
    ctx.strokeStyle = bordSombre;
    for (const p of pieces) {
      ctx.lineWidth = (p.trait ?? 0) + contour * 2 + 11;
      ctx.stroke(p.chemin);
    }
  } else if (bordSombre) {
    // Liseré sombre très fin autour du contour blanc (style « autocollant »)
    ctx.strokeStyle = 'rgba(40,30,20,0.55)';
    for (const p of pieces) {
      ctx.lineWidth = (p.trait ?? 0) + contour * 2 + 3;
      ctx.stroke(p.chemin);
    }
  }
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  for (const p of pieces) {
    ctx.lineWidth = (p.trait ?? 0) + contour * 2;
    ctx.stroke(p.chemin);
    if (!p.trait) ctx.fill(p.chemin);
  }
  for (const p of pieces) {
    if (p.trait) {
      ctx.strokeStyle = p.couleur;
      ctx.lineWidth = p.trait;
      ctx.stroke(p.chemin);
    } else {
      ctx.fillStyle = p.couleur;
      ctx.fill(p.chemin);
    }
  }
  ctx.restore();
}

function cercle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

function rectArrondi(x: number, y: number, l: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, l, h, r);
  return p;
}

function segment(x1: number, y1: number, x2: number, y2: number): Path2D {
  const p = new Path2D();
  p.moveTo(x1, y1);
  p.lineTo(x2, y2);
  return p;
}

/* ------------------------------------------------------------------ */
/* Personnages                                                         */
/* ------------------------------------------------------------------ */

export const PERSO = { largeur: 160, hauteur: 222, piedY: 200 };

export interface SpecPersonnage {
  peau: string;
  cheveux: string;
  coiffure: Coiffure;
  haut: string;
  pantalon: string;
  /** 0 sourire, 1 neutre, 2 renfrogné, 3 colère. */
  expression: number;
  /** 0 droit … 3 voûté sur le téléphone. */
  posture: number;
  telephone?: boolean;
  joueur?: boolean;
  /** Couleur du contour épais (Camille), pour qu'elle se détache des passants. */
  contour?: string;
  accessoire?: 'stethoscope' | 'globe' | 'livre' | 'loupe';
}

/** Dessine un personnage vu de face, en papier découpé. */
export function dessinerPersonnage(s: SpecPersonnage): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(PERSO.largeur, PERSO.hauteur);
  const cx = PERSO.largeur / 2;
  const p = Math.max(0, Math.min(3, s.posture));
  const chute = [0, 4, 10, 16][p]; // la tête descend vers le téléphone
  const haussement = p === 3 ? -4 : 0; // épaules relevées
  const piedY = PERSO.piedY;

  const teteY = 62 + chute;
  const teteR = 34;
  const epauleY = 104 + chute * 0.45 + haussement;
  const tailleY = 160;

  // Position de la main qui tient le téléphone (ou main droite au repos)
  const mainsTel = [
    [cx + 30, 146],
    [cx + 22, 128],
    [cx + 12, 116],
    [cx + 6, 108],
  ];
  const [telX, telY] = mainsTel[p];

  const pieces: Piece[] = [];
  const arriere: Piece[] = [];

  // Jambes et chaussures
  pieces.push({ chemin: rectArrondi(cx - 16, tailleY - 6, 14, piedY - tailleY, 5), couleur: s.pantalon });
  pieces.push({ chemin: rectArrondi(cx + 2, tailleY - 6, 14, piedY - tailleY, 5), couleur: s.pantalon });
  pieces.push({ chemin: ellipse(cx - 10, piedY - 2, 11, 6), couleur: nuancer(s.pantalon, 0.45) });
  pieces.push({ chemin: ellipse(cx + 10, piedY - 2, 11, 6), couleur: nuancer(s.pantalon, 0.45) });

  // Capuche du joueur (derrière la tête)
  if (s.joueur) {
    arriere.push({ chemin: ellipse(cx, teteY + 18, 40, 30), couleur: nuancer(s.haut, 0.15) });
  }

  // Cheveux longs (derrière la tête)
  if (s.coiffure === 'long') {
    const ch = new Path2D();
    ch.moveTo(cx - teteR - 2, teteY - 6);
    ch.quadraticCurveTo(cx - teteR - 10, teteY + 46, cx - teteR + 4, teteY + 52);
    ch.lineTo(cx + teteR - 4, teteY + 52);
    ch.quadraticCurveTo(cx + teteR + 10, teteY + 46, cx + teteR + 2, teteY - 6);
    ch.closePath();
    arriere.push({ chemin: ch, couleur: s.cheveux });
  }

  // Torse (trapèze arrondi)
  const torse = new Path2D();
  const lHaut = 30;
  const lBas = 33;
  torse.moveTo(cx - lHaut, epauleY + 8);
  torse.quadraticCurveTo(cx - lHaut, epauleY, cx - lHaut + 10, epauleY);
  torse.lineTo(cx + lHaut - 10, epauleY);
  torse.quadraticCurveTo(cx + lHaut, epauleY, cx + lHaut, epauleY + 8);
  torse.lineTo(cx + lBas, tailleY);
  torse.quadraticCurveTo(cx + lBas, tailleY + 6, cx + lBas - 6, tailleY + 6);
  torse.lineTo(cx - lBas + 6, tailleY + 6);
  torse.quadraticCurveTo(cx - lBas, tailleY + 6, cx - lBas, tailleY);
  torse.closePath();
  pieces.push({ chemin: torse, couleur: s.haut });

  // Bras
  const brasCouleur = nuancer(s.haut, 0.08);
  // Bras gauche (à l'écran) : pendant, ou plié pour tenir un objet
  let mainG: [number, number] = [cx - 40, epauleY + 44];
  if (s.accessoire === 'globe') mainG = [cx - 40, epauleY + 26];
  if (s.accessoire === 'livre') mainG = [cx - 20, epauleY + 40];
  pieces.push({ chemin: segment(cx - lHaut + 4, epauleY + 6, mainG[0], mainG[1]), couleur: brasCouleur, trait: 13 });
  // Bras droit : téléphone, loupe levée, ou pendant
  let mainD: [number, number] = [cx + 40, epauleY + 44];
  if (s.telephone) mainD = [telX, telY];
  if (s.accessoire === 'loupe') mainD = [cx + 44, epauleY - 6];
  pieces.push({ chemin: segment(cx + lHaut - 4, epauleY + 6, mainD[0], mainD[1]), couleur: brasCouleur, trait: 13 });
  pieces.push({ chemin: cercle(mainG[0], mainG[1], 7), couleur: s.peau });
  pieces.push({ chemin: cercle(mainD[0], mainD[1], 7), couleur: s.peau });

  // Tête
  pieces.push({ chemin: cercle(cx, teteY, teteR), couleur: s.peau });

  // Cheveux (dessus de la tête)
  const avant = cheveuxAvant(s.coiffure, cx, teteY, teteR, s.cheveux, s.haut);
  pieces.push(...avant);

  // Accessoires découpés avec le personnage
  if (s.accessoire === 'globe') {
    pieces.push({ chemin: segment(mainG[0], mainG[1] - 2, mainG[0], mainG[1] - 12), couleur: '#6b5a48', trait: 4 });
    pieces.push({ chemin: cercle(mainG[0], mainG[1] - 28, 17), couleur: '#5DA9E9' });
  }
  if (s.accessoire === 'livre') {
    pieces.push({ chemin: rectArrondi(cx - 36, epauleY + 10, 30, 40, 3), couleur: '#7A4A26' });
  }
  if (s.accessoire === 'loupe') {
    pieces.push({ chemin: segment(mainD[0], mainD[1], mainD[0] + 8, mainD[1] - 14), couleur: '#3b2a1e', trait: 5 });
    pieces.push({ chemin: cercle(mainD[0] + 14, mainD[1] - 26, 14), couleur: '#2f3a44' });
  }
  if (s.telephone) {
    pieces.push({ chemin: rectArrondi(telX - 8, telY - 16, 16, 26, 4), couleur: '#22252b' });
  }

  decouper(ctx, [...arriere, ...pieces], s.joueur ? 5 : 4, s.contour ?? !!s.joueur);
  appliquerGrain(ctx, 1);

  /* ---- Détails dessinés par-dessus la découpe ---- */
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ligne de séparation des jambes, ceinture
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - lBas + 4, tailleY + 1);
  ctx.lineTo(cx + lBas - 4, tailleY + 1);
  ctx.stroke();

  // Sweat à capuche du joueur : cordons
  if (s.joueur) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 6, epauleY + 4);
    ctx.lineTo(cx - 7, epauleY + 22);
    ctx.moveTo(cx + 6, epauleY + 4);
    ctx.lineTo(cx + 7, epauleY + 22);
    ctx.stroke();
    // Poche kangourou
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.roundRect(cx - 17, epauleY + 34, 34, 16, 6);
    ctx.stroke();
  }

  // Accessoires : détails
  if (s.accessoire === 'stethoscope') {
    // Revers de blouse
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, epauleY + 1);
    ctx.lineTo(cx, epauleY + 26);
    ctx.lineTo(cx + 14, epauleY + 1);
    ctx.moveTo(cx, epauleY + 26);
    ctx.lineTo(cx, tailleY + 4);
    ctx.stroke();
    // Tuyau du stéthoscope
    ctx.strokeStyle = '#3a3f47';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 13, epauleY + 2);
    ctx.quadraticCurveTo(cx - 12, epauleY + 30, cx + 4, epauleY + 32);
    ctx.moveTo(cx + 13, epauleY + 2);
    ctx.quadraticCurveTo(cx + 12, epauleY + 22, cx + 4, epauleY + 32);
    ctx.lineTo(cx + 8, epauleY + 40);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.strokeStyle = '#3a3f47';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + 9, epauleY + 45, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (s.accessoire === 'globe') {
    // Cravate
    ctx.fillStyle = '#B23A48';
    ctx.beginPath();
    ctx.moveTo(cx - 4, epauleY + 2);
    ctx.lineTo(cx + 4, epauleY + 2);
    ctx.lineTo(cx + 6, epauleY + 34);
    ctx.lineTo(cx, epauleY + 40);
    ctx.lineTo(cx - 6, epauleY + 34);
    ctx.closePath();
    ctx.fill();
    // Continents et méridiens du globe
    const gx = mainG[0];
    const gy = mainG[1] - 28;
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx, gy, 17, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#6DBB63';
    ctx.beginPath();
    ctx.ellipse(gx - 6, gy - 5, 7, 5, 0.6, 0, Math.PI * 2);
    ctx.ellipse(gx + 7, gy + 6, 6, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 7, 17, 0, 0, Math.PI * 2);
    ctx.moveTo(gx - 17, gy);
    ctx.lineTo(gx + 17, gy);
    ctx.stroke();
    ctx.restore();
  }
  if (s.accessoire === 'livre') {
    ctx.fillStyle = '#f3ead8';
    ctx.fillRect(cx - 8, epauleY + 12, 3, 36);
    ctx.strokeStyle = '#E2B84A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 30, epauleY + 20);
    ctx.lineTo(cx - 14, epauleY + 20);
    ctx.moveTo(cx - 30, epauleY + 26);
    ctx.lineTo(cx - 18, epauleY + 26);
    ctx.stroke();
    // Signet
    ctx.fillStyle = '#B23A48';
    ctx.fillRect(cx - 22, epauleY + 48, 4, 10);
  }
  if (s.accessoire === 'loupe') {
    const lx = mainD[0] + 14;
    const ly = mainD[1] - 26;
    const g = ctx.createRadialGradient(lx - 4, ly - 4, 2, lx, ly, 11);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(170,215,240,0.85)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, 10, 0, Math.PI * 2);
    ctx.fill();
    // Carte de presse au cou
    ctx.strokeStyle = '#2f3a44';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, epauleY + 2);
    ctx.lineTo(cx - 2, epauleY + 24);
    ctx.moveTo(cx + 10, epauleY + 2);
    ctx.lineTo(cx + 2, epauleY + 24);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 10, epauleY + 24, 20, 14);
    ctx.fillStyle = '#C0392B';
    ctx.fillRect(cx - 10, epauleY + 24, 20, 4);
    ctx.fillStyle = '#2f3a44';
    ctx.font = 'bold 5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESSE', cx, epauleY + 35);
  }

  // Écran du téléphone (lumineux)
  if (s.telephone) {
    ctx.fillStyle = '#d9ecff';
    ctx.beginPath();
    ctx.roundRect(telX - 6, telY - 14, 12, 20, 2);
    ctx.fill();
    ctx.fillStyle = '#2B59C3';
    ctx.fillRect(telX - 6, telY - 14, 12, 4);
  }

  // Visage
  dessinerVisage(ctx, s, cx, teteY, p);

  // Lunettes de l'historienne
  if (s.accessoire === 'livre') {
    ctx.strokeStyle = '#3a2a1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx - 12, teteY + 4, 8, 0, Math.PI * 2);
    ctx.moveTo(cx + 20, teteY + 4);
    ctx.arc(cx + 12, teteY + 4, 8, 0, Math.PI * 2);
    ctx.moveTo(cx - 4, teteY + 3);
    ctx.lineTo(cx + 4, teteY + 3);
    ctx.stroke();
  }

  // Lueur bleutée du téléphone sur le visage, quand il est penché dessus
  if (s.telephone && p >= 2) {
    const g = ctx.createRadialGradient(telX, telY - 10, 4, telX, telY - 10, 60);
    g.addColorStop(0, 'rgba(190,225,255,0.55)');
    g.addColorStop(1, 'rgba(190,225,255,0)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PERSO.largeur, PERSO.hauteur);
  }
  ctx.restore();
  return c;
}

function cheveuxAvant(coiffure: Coiffure, cx: number, ty: number, r: number, couleur: string, haut: string): Piece[] {
  const pieces: Piece[] = [];
  const calotte = (debut: number, fin: number) => {
    const p = new Path2D();
    p.arc(cx, ty, r + 2, debut, fin);
    p.quadraticCurveTo(cx, ty - r * 0.25, cx - (r + 2) * Math.cos(Math.PI - debut), ty + (r + 2) * Math.sin(debut));
    p.closePath();
    return p;
  };
  switch (coiffure) {
    case 'court':
      pieces.push({ chemin: calotte(Math.PI * 1.02, Math.PI * 1.98), couleur });
      break;
    case 'long':
      pieces.push({ chemin: calotte(Math.PI * 0.95, Math.PI * 2.05), couleur });
      break;
    case 'chignon':
      pieces.push({ chemin: cercle(cx, ty - r - 6, 13), couleur });
      pieces.push({ chemin: calotte(Math.PI * 1.0, Math.PI * 2.0), couleur });
      break;
    case 'casquette': {
      pieces.push({ chemin: calotte(Math.PI * 1.0, Math.PI * 2.0), couleur: nuancer(haut, -0.1) });
      const visiere = new Path2D();
      visiere.ellipse(cx + 8, ty - r * 0.42, r * 0.85, 7, 0, Math.PI, Math.PI * 2);
      visiere.closePath();
      pieces.push({ chemin: visiere, couleur: nuancer(haut, 0.15) });
      break;
    }
    case 'boucles':
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.05 + (i / 6) * 0.9);
        pieces.push({ chemin: cercle(cx + Math.cos(a) * (r - 2), ty + Math.sin(a) * (r - 2), 12), couleur });
      }
      break;
    case 'chauve':
      pieces.push({ chemin: ellipse(cx - r + 2, ty - 2, 6, 10), couleur });
      pieces.push({ chemin: ellipse(cx + r - 2, ty - 2, 6, 10), couleur });
      break;
  }
  return pieces;
}

function dessinerVisage(ctx: CanvasRenderingContext2D, s: SpecPersonnage, cx: number, ty: number, posture: number): void {
  const e = Math.max(0, Math.min(3, s.expression));
  const regardBas = posture >= 1 ? 3 + posture : 0;
  const yeuxY = ty + 4 + regardBas * 0.6;
  const ecart = 12;

  // Joues
  ctx.fillStyle = e === 3 ? 'rgba(220,60,50,0.45)' : 'rgba(240,120,120,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 21, yeuxY + 12, 6, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 21, yeuxY + 12, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Yeux
  ctx.fillStyle = '#1f1a17';
  if (posture >= 2 && e < 3) {
    // Paupières mi-closes, regard rivé vers le bas
    ctx.strokeStyle = '#1f1a17';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - ecart - 5, yeuxY + 1);
    ctx.lineTo(cx - ecart + 5, yeuxY + 2);
    ctx.moveTo(cx + ecart - 5, yeuxY + 2);
    ctx.lineTo(cx + ecart + 5, yeuxY + 1);
    ctx.stroke();
  } else {
    const ry = e === 3 ? 3.5 : 5.5;
    ctx.beginPath();
    ctx.ellipse(cx - ecart, yeuxY, 3.6, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + ecart, yeuxY, 3.6, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (e < 3) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - ecart + 1.2, yeuxY - 2, 1.3, 0, Math.PI * 2);
      ctx.arc(cx + ecart + 1.2, yeuxY - 2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sourcils
  ctx.strokeStyle = '#1f1a17';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (e === 2) {
    ctx.moveTo(cx - ecart - 6, yeuxY - 10);
    ctx.lineTo(cx - ecart + 5, yeuxY - 8);
    ctx.moveTo(cx + ecart + 6, yeuxY - 10);
    ctx.lineTo(cx + ecart - 5, yeuxY - 8);
  } else if (e === 3) {
    ctx.lineWidth = 3.4;
    ctx.moveTo(cx - ecart - 7, yeuxY - 12);
    ctx.lineTo(cx - ecart + 6, yeuxY - 5);
    ctx.moveTo(cx + ecart + 7, yeuxY - 12);
    ctx.lineTo(cx + ecart - 6, yeuxY - 5);
  }
  ctx.stroke();

  // Bouche
  const by = ty + 20 + regardBas * 0.5;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (e === 0) {
    ctx.arc(cx, by - 4, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (e === 1) {
    ctx.moveTo(cx - 5, by);
    ctx.lineTo(cx + 5, by);
    ctx.stroke();
  } else if (e === 2) {
    ctx.arc(cx, by + 6, 6, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#5a1712';
    ctx.ellipse(cx, by + 1, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 5, by - 3, 10, 2.5);
  }
}

/* ------------------------------------------------------------------ */
/* Décor                                                               */
/* ------------------------------------------------------------------ */

/** Ombre portée au sol (ellipse floue). */
export function dessinerOmbreSol(): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(120, 40);
  const g = ctx.createRadialGradient(60, 20, 4, 60, 20, 58);
  g.addColorStop(0, 'rgba(40,25,10,0.42)');
  g.addColorStop(1, 'rgba(40,25,10,0)');
  ctx.fillStyle = g;
  ctx.save();
  ctx.scale(1, 0.34);
  ctx.beginPath();
  ctx.arc(60, 20 / 0.34, 58, 0, Math.PI * 2);
  ctx.restore();
  ctx.fill();
  return c;
}

export function dessinerArbre(variante: number): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(220, 280);
  const verts = [
    ['#5E9E4F', '#7DBB63', '#9FD27F'],
    ['#4E8F5B', '#6CAE6E', '#94CC8A'],
  ][variante % 2];
  const tronc = new Path2D();
  tronc.moveTo(100, 270);
  tronc.lineTo(104, 170);
  tronc.lineTo(116, 170);
  tronc.lineTo(122, 270);
  tronc.closePath();
  const pieces: Piece[] = [
    { chemin: tronc, couleur: '#8A5A36' },
    { chemin: cercle(110, 120, 78), couleur: verts[0] },
    { chemin: cercle(70, 140, 50), couleur: verts[0] },
    { chemin: cercle(152, 138, 52), couleur: verts[0] },
    { chemin: cercle(100, 100, 52), couleur: verts[1] },
    { chemin: cercle(140, 92, 40), couleur: verts[1] },
    { chemin: cercle(92, 78, 28), couleur: verts[2] },
  ];
  decouper(ctx, pieces, 5);
  appliquerGrain(ctx, 1);
  // Quelques fruits / taches de lumière
  ctx.fillStyle = variante % 2 ? '#F2C14E' : '#E86A5B';
  for (const [x, y] of [[70, 130], [150, 120], [120, 160], [96, 108]]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function dessinerBanc(): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(190, 110);
  const bois = '#B9824F';
  const pieces: Piece[] = [
    { chemin: rectArrondi(20, 70, 10, 34, 3), couleur: '#3E4A3D' },
    { chemin: rectArrondi(160, 70, 10, 34, 3), couleur: '#3E4A3D' },
    { chemin: rectArrondi(10, 14, 170, 18, 5), couleur: bois },
    { chemin: rectArrondi(10, 36, 170, 18, 5), couleur: nuancer(bois, 0.05) },
    { chemin: rectArrondi(4, 62, 182, 16, 5), couleur: nuancer(bois, -0.1) },
  ];
  decouper(ctx, pieces, 4);
  appliquerGrain(ctx, 1);
  return c;
}

export function dessinerLampadaire(): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(70, 240);
  const vert = '#2F5D50';
  const lanterne = new Path2D();
  lanterne.moveTo(20, 40);
  lanterne.lineTo(50, 40);
  lanterne.lineTo(44, 66);
  lanterne.lineTo(26, 66);
  lanterne.closePath();
  const pieces: Piece[] = [
    { chemin: rectArrondi(31, 60, 8, 170, 3), couleur: vert },
    { chemin: rectArrondi(22, 222, 26, 12, 4), couleur: vert },
    { chemin: lanterne, couleur: '#FFE6A3' },
    { chemin: rectArrondi(16, 30, 38, 12, 5), couleur: vert },
    { chemin: cercle(35, 24, 7), couleur: vert },
  ];
  decouper(ctx, pieces, 4);
  appliquerGrain(ctx, 1);
  return c;
}

export function dessinerTableParasol(couleur: string): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(190, 200);
  const toile = new Path2D();
  toile.moveTo(14, 70);
  toile.quadraticCurveTo(95, -6, 176, 70);
  toile.closePath();
  const pieces: Piece[] = [
    { chemin: rectArrondi(91, 60, 8, 130, 3), couleur: '#5b4636' },
    { chemin: rectArrondi(40, 128, 110, 14, 6), couleur: '#ECE4D6' },
    { chemin: rectArrondi(60, 140, 8, 50, 3), couleur: '#7b6a5a' },
    { chemin: rectArrondi(122, 140, 8, 50, 3), couleur: '#7b6a5a' },
    { chemin: toile, couleur },
  ];
  decouper(ctx, pieces, 4);
  appliquerGrain(ctx, 1);
  // Rayures de la toile
  ctx.save();
  ctx.clip(toile);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(95, 30);
    ctx.lineTo(14 + i * 40, 72);
    ctx.lineTo(34 + i * 40, 72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  return c;
}

/** Pastille au-dessus d'un expert : couleur de la jauge + symbole de son métier. */
export function dessinerPastille(couleur: string, accessoire: string): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(64, 64);
  decouper(ctx, [{ chemin: cercle(32, 32, 22), couleur }], 4, true);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (accessoire) {
    case 'stethoscope': // croix médicale
      ctx.fillRect(28, 20, 8, 24);
      ctx.fillRect(20, 28, 24, 8);
      break;
    case 'globe':
      ctx.arc(32, 32, 11, 0, Math.PI * 2);
      ctx.moveTo(21, 32);
      ctx.lineTo(43, 32);
      ctx.ellipse(32, 32, 5, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'livre':
      ctx.moveTo(32, 24);
      ctx.lineTo(32, 43);
      ctx.moveTo(32, 24);
      ctx.quadraticCurveTo(26, 20, 19, 23);
      ctx.lineTo(19, 41);
      ctx.quadraticCurveTo(26, 39, 32, 43);
      ctx.quadraticCurveTo(38, 39, 45, 41);
      ctx.lineTo(45, 23);
      ctx.quadraticCurveTo(38, 20, 32, 24);
      ctx.stroke();
      break;
    case 'loupe':
      ctx.arc(29, 29, 8, 0, Math.PI * 2);
      ctx.moveTo(35, 35);
      ctx.lineTo(43, 43);
      ctx.stroke();
      break;
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Sol de la place, vu de dessus                                       */
/* ------------------------------------------------------------------ */

export interface Obstacle {
  x: number;
  y: number;
  r: number;
}

/** Dessine le sol complet (une seule grande texture). */
export function dessinerSol(l: number, h: number, fontaine: Obstacle): HTMLCanvasElement {
  const [c, ctx] = creerCanvas(l, h);

  // Fond kraft
  ctx.fillStyle = '#CFB58C';
  ctx.fillRect(0, 0, l, h);
  appliquerGrain(ctx, 1.4);

  const marge = 46;

  // Ombre portée de la grande feuille « place »
  ctx.fillStyle = 'rgba(70,45,20,0.25)';
  ctx.beginPath();
  ctx.roundRect(marge + 10, marge + 14, l - marge * 2, h - marge * 2, 46);
  ctx.fill();

  // Calque intermédiaire pour la place (pour appliquer grain et contour)
  const [pc, pctx] = creerCanvas(l, h);
  const pieces: Piece[] = [{ chemin: rectArrondi(marge, marge, l - marge * 2, h - marge * 2, 46), couleur: '#ECE5D6' }];
  decouper(pctx, pieces, 6);

  // Pavés : grille légère, en léger décalage
  pctx.save();
  pctx.clip(pieces[0].chemin);
  pctx.strokeStyle = 'rgba(120,100,80,0.10)';
  pctx.lineWidth = 2;
  const pas = 56;
  for (let y = marge; y < h; y += pas) {
    pctx.beginPath();
    pctx.moveTo(0, y);
    pctx.lineTo(l, y);
    pctx.stroke();
    const decal = ((y - marge) / pas) % 2 ? pas / 2 : 0;
    for (let x = marge + decal; x < l; x += pas) {
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x, y + pas);
      pctx.stroke();
    }
  }
  pctx.restore();

  // Pelouses aux quatre coins (formes organiques)
  const pelouse = (x: number, y: number, rx: number, ry: number, graine: number) => {
    const p = new Path2D();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const bruit = 1 + 0.09 * Math.sin(a * 3 + graine) + 0.05 * Math.cos(a * 5 + graine * 2);
      const px = x + Math.cos(a) * rx * bruit;
      const py = y + Math.sin(a) * ry * bruit;
      if (i === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    p.closePath();
    return p;
  };
  const pelouses: Piece[] = [
    { chemin: pelouse(marge + 150, marge + 120, 190, 130, 1), couleur: '#9CC58A' },
    { chemin: pelouse(l - marge - 160, marge + 120, 200, 120, 2), couleur: '#93BE83' },
    { chemin: pelouse(marge + 170, h - marge - 120, 210, 120, 3), couleur: '#93BE83' },
    { chemin: pelouse(l - marge - 150, h - marge - 130, 190, 135, 4), couleur: '#9CC58A' },
  ];
  decouper(pctx, pelouses, 5);
  // Fleurs dans les pelouses
  const fleurs = ['#E86A5B', '#F2C14E', '#FFFFFF', '#C77DBA'];
  for (let i = 0; i < 70; i++) {
    const p = pelouses[i % 4];
    const cxp = [marge + 150, l - marge - 160, marge + 170, l - marge - 150][i % 4];
    const cyp = [marge + 120, marge + 120, h - marge - 120, h - marge - 130][i % 4];
    const x = cxp + (Math.random() - 0.5) * 300;
    const y = cyp + (Math.random() - 0.5) * 200;
    if (!pctx.isPointInPath(p.chemin, x, y)) continue;
    pctx.fillStyle = fleurs[i % fleurs.length];
    pctx.beginPath();
    pctx.arc(x, y, 4 + Math.random() * 3, 0, Math.PI * 2);
    pctx.fill();
  }

  // Terrasse de café en planches (en haut à droite, sous la pelouse)
  const terrasse = rectArrondi(l - marge - 520, marge + 250, 380, 190, 14);
  decouper(pctx, [{ chemin: terrasse, couleur: '#C89F73' }], 5);
  pctx.save();
  pctx.clip(terrasse);
  pctx.strokeStyle = 'rgba(90,60,30,0.22)';
  pctx.lineWidth = 2;
  for (let x = l - marge - 520; x < l - marge - 140; x += 26) {
    pctx.beginPath();
    pctx.moveTo(x, marge + 250);
    pctx.lineTo(x, marge + 440);
    pctx.stroke();
  }
  pctx.restore();

  // Fontaine centrale vue de dessus
  const { x: fx, y: fy, r: fr } = fontaine;
  decouper(
    pctx,
    [
      { chemin: cercle(fx, fy, fr), couleur: '#CFC6B8' },
      { chemin: cercle(fx, fy, fr - 22), couleur: '#7FC2E0' },
      { chemin: cercle(fx, fy, 30), couleur: '#CFC6B8' },
    ],
    6,
  );
  pctx.strokeStyle = 'rgba(255,255,255,0.55)';
  pctx.lineWidth = 3;
  for (const rr of [48, 66, 84]) {
    pctx.beginPath();
    pctx.arc(fx, fy, rr, -0.4 + rr / 60, 1.4 + rr / 60);
    pctx.stroke();
  }
  pctx.fillStyle = '#9DD4EC';
  pctx.beginPath();
  pctx.arc(fx, fy, 14, 0, Math.PI * 2);
  pctx.fill();

  appliquerGrain(pctx, 1);

  // Ombre de la fontaine, puis report du calque sur le fond
  ctx.drawImage(pc, 0, 0);
  return c;
}
