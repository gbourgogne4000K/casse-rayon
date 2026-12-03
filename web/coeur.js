/* Casse-Rayon : lecture du rapport Mercalys et calculs. Aucun affichage ici, pour pouvoir tout tester avec Node. */
(function (racine) {
'use strict';
const MOIS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const deux = n => String(n).padStart(2, '0');
// Titre de colonne comparable : sans accent, sans ponctuation, en minuscules.
const net = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();

// Nombre français ou anglais : « 1 234,56 », « 12,5 % », « (3,20) » (négatif comptable).
function nombre(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[\s  €%]/g, '');
  const neg = /^\(.*\)$/.test(s) || /^\d.*-$/.test(s);
  s = s.replace(/[()]/g, '').replace(/-$/, '');
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? (neg ? -n : n) : 0;
}
// Code EAN ou ITM8 : chiffres seulement, zéros de tête retirés pour rapprocher les fichiers entre eux.
const code = v => String(typeof v === 'number' ? Math.round(v) : v ?? '').trim().replace(/[.,]0+$/, '').replace(/\D/g, '').replace(/^0+/, '');

const COLONNES = {
  itm8: ['itm8 prio','itm8','code itm8','code article'], ean: ['ean prio','ean','code ean','code barre','ean13'],
  nom: ['libelle','nom article','designation'], mode: ['mode de gestion','mode gestion','gestion'],
  cdt: ['cdt achat','cdt','conditionnement'], rotation: ['rotation vente','rotation'], dlv: ['dlv','dlc'],
  mois: ['annee mois'], semaine: ['annee semaine'], ventes: ['ventes qte'], ca: ['ventes pv ttc'],
  valMarge: ['ventes val marges','ventes valeur marges'], marge: ['ventes % marge','ventes %marge','ventes pct marge','% marge'],
  casse: ['dons casse et stickage qte','dons et casse qte'], casseHT: ['dons casse et stickage pa ht','dons et casse pa ht'],
  casseTTC: ['dons casse et stickage pv ttc','dons et casse pv ttc'],
  rentab: ['rentabilite','rentabilite reelle','rentabilite nette','rentabilite euros','rentabilite reelle euros']
};
function colonnes(titres) {
  const t = titres.map(net), c = {};
  for (const k in COLONNES) c[k] = COLONNES[k].map(n => t.indexOf(n)).find(i => i >= 0) ?? -1;
  if (c.rentab < 0) c.rentab = t.findIndex(x => x.startsWith('rentab'));
  return c;
}

// Semaine ISO : lundi de la semaine s de l'année a, en UTC.
function lundi(a, s) { const j = new Date(Date.UTC(a, 0, 4)).getUTCDay() || 7; return new Date(Date.UTC(a, 0, 4 - (j - 1) + (s - 1) * 7)); }
function cle(type, a, n) {
  a = +a; n = +n;
  if (a < 2000 || a > 2100 || n < 1 || n > (type === 'semaine' ? 53 : 12)) return null;
  return type === 'semaine' ? `${a}-S${deux(n)}` : `${a}-${deux(n)}`;
}
const typeDe = p => /-S\d\d$/.test(p) ? 'semaine' : 'mois';
function nomPeriode(p) {
  const m = /^(\d{4})-(S?)(\d\d)$/.exec(p || ''); if (!m) return p || '';
  return m[2] ? `Semaine ${+m[3]} - ${m[1]}` : `${MOIS[m[3] - 1]} ${m[1]}`;
}
function finPeriode(p) {
  const m = /^(\d{4})-(S?)(\d\d)$/.exec(p); if (!m) return null;
  if (m[2]) { const l = lundi(+m[1], +m[3]); l.setUTCDate(l.getUTCDate() + 7); return l; }
  return new Date(Date.UTC(+m[1], +m[3], 1));
}
const jours = p => typeDe(p) === 'semaine' ? 7 : new Date(Date.UTC(+p.slice(0, 4), +p.slice(5), 0)).getUTCDate();
function finie(p, auj = new Date()) { return finPeriode(p) <= new Date(Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate())); }
const anneeAvant = p => `${+p.slice(0, 4) - 1}${p.slice(4)}`;

// « Du 05/2026 au 05/2026 » dans l'en-tête. Au-delà de 12, ou si le fichier s'appelle S05, c'est une semaine.
function periodeEntete(txt, nomFichier) {
  const tout = [...String(txt || '').matchAll(/(\d{1,2})\/(\d{4})/g)].map(m => [+m[2], +m[1]]);
  if (!tout.length) return { periode: null };
  const sem = tout.some(x => x[1] > 12) || /(^|[^a-z0-9])S\s*0?([1-9]|[1-4]\d|5[0-3])(?!\d)/i.test(nomFichier || '');
  const d = tout[0], f = tout[1] || d;
  if (d[0] !== f[0] || d[1] !== f[1]) return { periode: null, plage: true };
  return { periode: cle(sem ? 'semaine' : 'mois', d[0], d[1]) };
}

/* Transforme les lignes d'un tableau en imports prêts à enregistrer : [{periode, produits}] (une entrée par période). */
function lireTableau(lignes, nomFichier) {
  let h = -1;
  for (let i = 0; i < Math.min(30, lignes.length); i++) {
    const t = (lignes[i] || []).map(net);
    if (t.filter(x => Object.values(COLONNES).some(l => l.includes(x))).length >= 3) { h = i; break; }
  }
  const c = h >= 0 ? colonnes(lignes[h]) : null;
  if (!c || (c.ean < 0 && c.itm8 < 0) || c.nom < 0 || c.ventes < 0 || (c.casse < 0 && c.casseHT < 0))
    throw new Error('Fichier non reconnu. Il faut le rapport Mercalys « Vente Casse + Dons + Stickage », avec au moins : EAN ou ITM8, Libellé, Ventes (Qté) et Dons, Casse et Stickage.');
  const haut = lignes.slice(0, h).map(l => (l || []).filter(x => x !== '' && x != null).join(' '));
  const pdv = (/(\d+)/.exec(haut[0] || '') || [])[1] || '';
  // L'en-tête donne le magasin, la période et le rayon ; on ne garde pour la période que la ligne « du ... au ... ».
  const lp = haut.find(l => /du\s+\d{1,2}\/\d{4}\s+au/i.test(l)) || haut[3] || '';
  const entete = periodeEntete(lp, nomFichier);
  const brutRayon = String((lignes[5] && h > 5 ? lignes[5][0] : '') || '').trim();
  const rayon = brutRayon.replace(/^du\s+(.+?)\s+à\s+(.+)$/i, (_, a, b) => a === b ? a : `${a} - ${b}`);
  const val = (l, k) => c[k] >= 0 ? l[c[k]] : '';
  const groupes = new Map(); let ignorees = 0, marges = [];
  const colP = c.mois >= 0 ? c.mois : c.semaine;
  for (let i = h + 1; i < lignes.length; i++) {
    const l = lignes[i]; if (!l || !l.some(x => x !== '' && x != null)) continue;
    const ean = code(val(l, 'ean')), itm8 = code(val(l, 'itm8')), nom = String(val(l, 'nom') ?? '').trim();
    if ((!ean && !itm8) || /^total/i.test(nom) || /total/i.test(String(val(l, 'itm8') ?? '')) || /^total/i.test(String(l[0] ?? ''))) { ignorees++; continue; }
    let p = entete.periode;
    if (colP >= 0) {
      const m = /(\d{4})\s*\/\s*(\d{1,2})/.exec(String(l[colP] ?? ''));
      p = m ? cle(c.mois >= 0 ? 'mois' : 'semaine', m[1], m[2]) : null;
      if (!p) { ignorees++; continue; }
    }
    const mode = String(val(l, 'mode') ?? '').trim();
    const q = { ean, itm8, nom: nom || `Produit ${ean || itm8}`, mode, reappro: /r[ée]appro/i.test(mode),
      cdt: Math.max(0, nombre(val(l, 'cdt'))), rotM: Math.max(0, nombre(val(l, 'rotation'))), dlv: Math.max(0, nombre(val(l, 'dlv'))),
      ventes: nombre(val(l, 'ventes')), ca: nombre(val(l, 'ca')), valMarge: nombre(val(l, 'valMarge')), marge: nombre(val(l, 'marge')),
      casse: Math.abs(nombre(val(l, 'casse'))), casseHT: Math.abs(nombre(val(l, 'casseHT'))), casseTTC: Math.abs(nombre(val(l, 'casseTTC'))),
      rentab: c.rentab >= 0 && String(val(l, 'rentab') ?? '') !== '' ? nombre(val(l, 'rentab')) : null };
    marges.push(Math.abs(q.marge));
    if (q.rentab === null) q.rentab = q.valMarge - q.casseHT;
    const g = groupes.get(p) || new Map(); groupes.set(p, g);
    const id = cleProduit(q), deja = g.get(id);
    if (deja) for (const k of ['ventes','ca','valMarge','casse','casseHT','casseTTC','rentab']) deja[k] += q[k]; else g.set(id, q);
  }
  // Excel stocke parfois 25 % sous la forme 0,25.
  const enRatio = marges.some(x => x > 0) && Math.max(...marges.slice(0, 50000)) <= 1;
  const periodes = [...groupes].map(([periode, g]) => ({ periode, produits: [...g.values()].map(q => enRatio ? { ...q, marge: q.marge * 100 } : q) }));
  if (!periodes.length) throw new Error('Aucun produit trouvé dans ce fichier.');
  const manque = ['cdt','dlv','rotation','rentab'].filter(k => c[k] < 0);
  return { pdv, rayon, plage: !!entete.plage && colP < 0, multi: colP >= 0, periodes, ignorees, manque };
}
const cleProduit = p => p.ean || 'i' + p.itm8;

// CSV : séparateur deviné, guillemets gérés.
function lireCsv(texte) {
  texte = texte.replace(/^﻿/, '');
  const sep = [';', '\t', ','].map(s => [s, texte.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const out = []; let l = [], v = '', g = false;
  for (let i = 0; i < texte.length; i++) {
    const ch = texte[i];
    if (g) { if (ch === '"') { if (texte[i + 1] === '"') { v += '"'; i++; } else g = false; } else v += ch; }
    else if (ch === '"' && v === '') g = true;
    else if (ch === sep) { l.push(v); v = ''; }
    else if (ch === '\n') { l.push(v.replace(/\r$/, '')); out.push(l); l = []; v = ''; }
    else v += ch;
  }
  if (v !== '' || l.length) { l.push(v.replace(/\r$/, '')); out.push(l); }
  return out;
}

// Ventes ramenées à la semaine, seulement quand la période est terminée.
const rotationReelle = (ventes, p, auj) => finie(p, auj) ? Math.max(0, ventes) * 7 / jours(p) : null;
// Ce qui reste d'un colis à la date limite. Rotation connue et nulle : tout le colis est perdu.
const casseTheorique = (cdt, rot, dlv) => cdt <= 0 || dlv <= 0 ? null : Math.max(0, cdt - rot * dlv / 7);

const PROFILS = {
  critique:   { nom: 'Critique', couleur: '#c62828', conseil: 'Perd de l\'argent, et le colis est trop gros pour vos ventes. À retirer, à remplacer ou à commander moins.' },
  anormale:   { nom: 'Casse anormale', couleur: '#00838f', conseil: 'Vous vendez assez pour écouler le colis avant la date. Vérifier commandes, rotation en rayon et stockage.' },
  surveiller: { nom: 'À surveiller', couleur: '#ef6c00', conseil: 'Risque de casse élevé, pertes encore contenues. À suivre sur 2 ou 3 périodes.' },
  sansvente:  { nom: 'Réappro sans vente', couleur: '#6a1b9a', conseil: 'En réappro mais rien de vendu. Vérifier le stock et la présence en rayon.' },
  booster:    { nom: 'À booster', couleur: '#1565c0', conseil: 'Pas de casse mais peu de ventes. Visibilité, promotion, facing.' },
  contexte:   { nom: 'À examiner', couleur: '#6d4c41', conseil: 'De la casse, sans cause évidente dans les chiffres. À voir au cas par cas.' },
  incomplet:  { nom: 'Données manquantes', couleur: '#757575', conseil: 'Colis ou durée de vie absent du fichier : la casse prévue n\'est pas calculable.' },
  ok:         { nom: 'Sans souci', couleur: '#2e7d32', conseil: 'Rien à signaler.' }
};
function profil(p, r) {
  if (p.reappro && p.ventes <= 0 && p.casse <= 0) return 'sansvente';
  if (p.casse > 0 || p.casseHT > 0) {
    if (p.th === null) return 'incomplet';
    if (p.th > 0 && p.rentab < 0) return 'critique';
    if (p.th === 0) return 'anormale';
    return p.thPct >= r.seuilRisque ? 'surveiller' : 'contexte';
  }
  if (p.thPct >= r.seuilRisque && p.ventes > 0) return 'surveiller';
  return p.ventes > 0 && p.ventes <= r.seuilBoost ? 'booster' : 'ok';
}
const REGLAGES = { seuilRisque: 25, seuilBoost: 2, lissage: 3, objectif: 25 };

/* Analyse d'un rayon sur une période. historique = {periode: [produits]} du même rayon. */
function analyser(historique, periode, reglages, auj) {
  const r = { ...REGLAGES, ...reglages }, type = typeDe(periode);
  const ps = Object.keys(historique).filter(p => typeDe(p) === type && p <= periode).sort().slice(-Math.max(1, r.lissage));
  const index = ps.map(p => new Map(historique[p].map(x => [cleProduit(x), x])));
  const avant = new Map((historique[anneeAvant(periode)] || []).map(x => [cleProduit(x), x]));
  const indice = saison(historique, periode);
  const produits = (historique[periode] || []).map(p => {
    const id = cleProduit(p);
    const rots = ps.map((q, i) => index[i].has(id) ? rotationReelle(index[i].get(id).ventes, q, auj) : null).filter(x => x !== null);
    const reelle = finie(periode, auj) && rots.length ? rots.reduce((a, b) => a + b, 0) / rots.length : null;
    const rot = reelle ?? p.rotM, th = casseTheorique(p.cdt, rot, p.dlv);
    const thM = casseTheorique(p.cdt, p.rotM, p.dlv);
    const q = { ...p, id, rot, reelle, th, thM, thPct: th === null ? 0 : th / p.cdt * 100, saison: indice(id), n1: avant.get(id) || null };
    q.profil = profil(q, r); return q;
  });
  const ids = new Set(produits.map(p => p.id)), s = k => produits.reduce((a, p) => a + p[k], 0);
  const perdus = [...avant.values()].filter(x => !ids.has(cleProduit(x)) && x.ventes > 0).map(x => ({ ...x, id: cleProduit(x) })).sort((a, b) => b.rentab - a.rentab);
  const perte = k => produits.filter(p => p.profil === k).reduce((a, p) => a + p.casseHT, 0);
  return { periode, produits, perdus, aN1: avant.size > 0, nouveaux: avant.size ? produits.filter(p => !p.n1).length : 0,
    total: { ca: s('ca'), casseHT: s('casseHT'), casseTTC: s('casseTTC'), rentab: s('rentab'), ventes: s('ventes'), casse: s('casse'),
      taux: s('ca') ? s('casseTTC') / s('ca') * 100 : 0 },
    balance: { assortiment: perte('critique'), gestion: perte('anormale') } };
}
// Indice de saison : ventes habituelles de ce mois comparées à la moyenne. Il faut au moins 6 mois différents.
// Les ventes sont rangées une seule fois par produit, sinon un gros rayon serait très lent.
function saison(historique, periode) {
  if (typeDe(periode) !== 'mois') return () => null;
  const tout = new Map();
  for (const p in historique) if (typeDe(p) === 'mois') for (const x of historique[p]) {
    const id = cleProduit(x), par = tout.get(id) || {}; tout.set(id, par); (par[p.slice(5)] ||= []).push(x.ventes);
  }
  return id => {
    const moy = Object.fromEntries(Object.entries(tout.get(id) || {}).map(([m, v]) => [m, v.reduce((a, b) => a + b, 0) / v.length])), v = Object.values(moy);
    if (v.length < 6) return null;
    const g = v.reduce((a, b) => a + b, 0) / v.length;
    return g ? moy[periode.slice(5)] / g : null;
  };
}

const ACTIONS = { supprimer: ['Supprimer', .8], remplacer: ['Remplacer', .6], commander: ['Commander', 0], casse: ['Casse exceptionnelle', 0], commerciale: ['Action commerciale', .3], observer: ['En observation', 0] };
// Coefficients prudents : supprimer 80 % (une partie des ventes se reporte sur d'autres produits), remplacer 60 % (le remplaçant
// aura aussi de la casse), action commerciale 30 %. Une casse exceptionnelle ne se serait pas répétée : aucun gain à compter.
// Économie prévue par mois = casse moyenne (prix d'achat HT) par mois x coefficient de l'action. C'est une estimation.
function economie(historique, id, action) {
  const ps = Object.keys(historique), type = ps.some(p => typeDe(p) === 'mois') ? 'mois' : 'semaine';
  const v = ps.filter(p => typeDe(p) === type).map(p => historique[p].find(x => cleProduit(x) === id)).filter(Boolean).map(x => x.casseHT);
  if (!v.length) return 0;
  return v.reduce((a, b) => a + b, 0) / v.length * (type === 'semaine' ? 52 / 12 : 1) * (ACTIONS[action]?.[1] || 0);
}

/* Fichier .LST : première ligne I (codes ITM8) ou E (codes EAN) suivie du nombre sur 7 chiffres, puis un code de 13 chiffres par ligne. */
function lst(lettre, codes) {
  const u = [...new Set(codes.map(code).filter(Boolean))].map(x => x.padStart(13, '0'));
  return [lettre + String(u.length).padStart(7, '0'), ...u].join('\r\n');
}
/* Un fichier ne mélange jamais les deux sortes de codes : ITM8, sauf si l'EAN permet de mettre plus de produits. */
function lstProduits(produits) {
  const i = produits.filter(p => p.itm8), e = produits.filter(p => /^\d{7,14}$/.test(p.ean || ''));
  const enEan = e.length > i.length, pris = enEan ? e : i;
  return { texte: pris.length ? lst(enEan ? 'E' : 'I', pris.map(p => enEan ? p.ean : p.itm8)) : null, enEan, pris: pris.length, oublies: produits.filter(p => !pris.includes(p)) };
}

// Cadencier (facultatif) : une liste de produits commandables, pour proposer des remplaçants.
function lireCadencier(lignes) {
  const noms = { ean: ['ean13','ean','ean prio','code ean'], itm8: ['itm8','code itm8','itm8 prio'], nom: ['libelle','designation','nom article'], famille: ['famille','libelle famille'],
    sous: ['sous famille','libelle sous famille'], prix: ['prix public ttc','pv ttc','prix','pvc'], cdt: ['conditionnement','cdt','cdt achat','colis'], statut: ['statut'] };
  for (let h = 0; h < Math.min(50, lignes.length); h++) {
    const t = (lignes[h] || []).map(net), c = {};
    for (const k in noms) c[k] = noms[k].map(n => t.indexOf(n)).find(i => i >= 0) ?? -1;
    if (c.nom < 0 || (c.ean < 0 && c.itm8 < 0)) continue;
    const v = (l, k) => c[k] >= 0 ? l[c[k]] : '';
    return lignes.slice(h + 1).filter(Boolean).map(l => ({ ean: code(v(l, 'ean')), itm8: code(v(l, 'itm8')), nom: String(v(l, 'nom') ?? '').trim(), famille: String(v(l, 'famille') ?? '').trim(),
      sous: String(v(l, 'sous') ?? '').trim(), prix: nombre(v(l, 'prix')), cdt: nombre(v(l, 'cdt')), statut: String(v(l, 'statut') ?? '').trim() }))
      .filter(x => x.nom && (x.ean || x.itm8) && !/^s$/i.test(x.statut));
  }
  throw new Error('Cadencier non reconnu : il faut au moins une colonne Libellé et une colonne EAN ou ITM8.');
}
const mots = s => net(s).split(' ').filter(m => m.length > 2 && !/^\d+(g|kg|cl|l|ml)?$/.test(m));
/* Remplaçants : même sous-famille d'abord, sinon mots du libellé en commun. Les produits déjà en rayon sont écartés. */
function remplacants(produit, cadencier, enRayon, vus) {
  const meme = x => (x.ean && x.ean === produit.ean) || (x.itm8 && x.itm8 === produit.itm8);
  const fiche = cadencier.find(meme), m = mots(produit.nom);
  return cadencier.filter(x => !meme(x) && !enRayon.has(x.ean) && !enRayon.has('i' + x.itm8)).map(x => {
    const mx = mots(x.nom), communs = m.filter(y => mx.includes(y)).length / Math.max(1, m.length);
    const sous = fiche && fiche.sous && fiche.sous === x.sous && fiche.famille === x.famille;
    return { ...x, sous_ok: !!sous, deja: vus.get(x.ean) || null, score: (sous ? 2 : 0) + communs + (vus.get(x.ean)?.ventes > 0 ? .5 : 0), communs };
  }).filter(x => x.sous_ok || x.communs >= .3).sort((a, b) => b.score - a.score).slice(0, 8);
}

// Scan : code complet, ITM8, ou code au poids/prix (commence par 2 : seuls les 7 premiers chiffres comptent).
function chercher(saisi, produits) {
  const k = code(saisi); if (!k) return null;
  return produits.find(p => p.ean === k || p.itm8 === k) || (k.length === 13 && k[0] === '2' ? produits.find(p => p.ean.length === 13 && p.ean.slice(0, 7) === k.slice(0, 7)) : null) || null;
}

// Dessin d'un code-barres EAN-13 : suite de 95 barres (1 noir, 0 blanc). null si le code n'est pas valable.
function ean13(v) {
  const s = code(v).padStart(13, '0'); if (s.length !== 13 || /^0+$/.test(s)) return null;
  const somme = [...s.slice(0, 12)].reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0);
  if ((10 - somme % 10) % 10 !== +s[12]) return null;
  const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const R = L.map(x => [...x].map(b => 1 - b).join('')), G = R.map(x => [...x].reverse().join(''));
  const par = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][s[0]];
  return '101' + [...s.slice(1, 7)].map((d, i) => (par[i] === 'L' ? L : G)[d]).join('') + '01010' + [...s.slice(7)].map(d => R[d]).join('') + '101';
}
const api = { MOIS, nombre, code, lireTableau, lireCsv, periodeEntete, cle, typeDe, nomPeriode, jours, finie, anneeAvant, rotationReelle, casseTheorique, PROFILS, REGLAGES, analyser, saison, ACTIONS, economie, lst, lstProduits, lireCadencier, remplacants, chercher, ean13, cleProduit, net };
if (typeof module !== 'undefined') module.exports = api; else racine.Coeur = api;
})(this);
