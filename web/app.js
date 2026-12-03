'use strict';
/* Écrans de Casse-Rayon. Les calculs sont dans coeur.js ; l'enregistrement passe par le petit serveur local de l'exe. */
const $ = s => document.querySelector(s), C = Coeur, jeton = new URLSearchParams(location.search).get('j') || '';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = n => (+n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), eur = n => f2(n) + ' €', f1 = n => (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const VIDE = () => ({ version: 1, rayons: {}, actions: [], cadencier: [], reglages: { ...C.REGLAGES } });
let D = VIDE(), V = { ecran: 'import', rayon: '', periode: '', profil: '', texte: '', tri: 'casseHT', sens: -1 }, memo = null, bulleT;
const ECRANS = { import: 'Importer', diag: 'Diagnostic', compare: 'N / N-1', evol: 'Évolution', actions: 'Actions', scan: 'Scan', reglages: 'Réglages' };
function dire(t, mal) { const b = $('#bulle'); b.textContent = t; b.className = 'vu' + (mal ? ' mal' : ''); clearTimeout(bulleT); bulleT = setTimeout(() => b.className = '', mal ? 8000 : 3200); }
// Fenêtre dans la page (jamais de popup du navigateur). Renvoie la valeur du bouton choisi.
function fenetre(html, apres) { const d = $('#fenetre'); d.innerHTML = html; d.returnValue = ''; if (!d.open) d.showModal(); apres?.(d); return new Promise(r => { d.onclose = () => r(d.returnValue); d.onclick = x => { const v = x.target.closest?.('[data-fin]'); if (v) d.close(v.dataset.fin); }; }); }
const confirmer = (t, b) => fenetre(`<h2>${e(t)}</h2><div class="rang"><button class="fort" data-fin="oui">${e(b)}</button><button data-fin="">Annuler</button></div>`).then(v => v === 'oui');
// Les enregistrements passent un par un, dans l'ordre. En cas d'échec, on le dit clairement.
let file = Promise.resolve();
function enregistrer() { memo = null; const corps = JSON.stringify(D); file = file.then(async () => { const r = await fetch('/api/donnees', { method: 'PUT', headers: { 'X-Jeton': jeton }, body: corps }); if (!r.ok) throw 0; }).catch(() => dire('Enregistrement impossible. Ne fermez pas : faites une sauvegarde dans Réglages.', true)); return file; }
const rayon = () => D.rayons[V.rayon], hist = () => rayon()?.periodes || {};
function analyse() { if (!hist()[V.periode]) return null; return memo ||= C.analyser(hist(), V.periode, D.reglages); }
function telecharger(nom, contenu, type = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const propre = s => s.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'export';
const puce = k => `<span class="puce" style="background:${C.PROFILS[k].couleur}">${C.PROFILS[k].nom}</span>`;
const actionDe = id => D.actions.find(a => a.rayon === V.rayon && a.id === id && a.etat === 'encours');

function choix() {
  const rs = Object.entries(D.rayons).sort((a, b) => a[1].nom.localeCompare(b[1].nom)); if (!D.rayons[V.rayon]) V.rayon = rs[0]?.[0] || '';
  const ps = Object.keys(hist()).sort((a, b) => C.typeDe(a) === C.typeDe(b) ? b.localeCompare(a) : C.typeDe(a) === 'mois' ? -1 : 1); if (!hist()[V.periode]) V.periode = ps[0] || '';
  $('#rayon').innerHTML = rs.map(([k, r]) => `<option value="${e(k)}" ${k === V.rayon ? 'selected' : ''}>${e(r.nom)}</option>`).join('');
  $('#periode').innerHTML = ps.map(p => `<option value="${p}" ${p === V.periode ? 'selected' : ''}>${e(C.nomPeriode(p))}</option>`).join('');
  $('#menu').innerHTML = Object.entries(ECRANS).map(([k, n]) => `<button data-ecran="${k}" class="${k === V.ecran ? 'actif' : ''}">${n}</button>`).join('');
}
function dessiner() { memo = null; choix(); const v = $('#vue'); if (['diag', 'compare', 'evol', 'scan'].includes(V.ecran) && !analyse()) { v.innerHTML = '<div class="bloc"><h1>Aucune donnée</h1><p>Importez d\'abord un rapport Mercalys.</p><button class="fort" data-ecran="import">Importer un fichier</button></div>'; return; } VUES[V.ecran](v); }

const VUES = {
  import(v) {
    v.innerHTML = `<h1>Importer</h1><div class="bloc depot" id="depot"><h2>Déposez vos fichiers Mercalys ici</h2><p class="gris">Rapport « Vente Casse + Dons + Stickage » · xlsx, xls, xlsm ou csv · un ou plusieurs fichiers, une ou plusieurs périodes</p><button class="fort" id="ouvrir">Choisir des fichiers</button> <button id="demo">Essayer avec un exemple</button><input type="file" id="fichiers" multiple accept=".xlsx,.xls,.xlsm,.csv" hidden></div>
    <div class="bloc"><h2>Périodes enregistrées</h2>${Object.keys(D.rayons).length ? `<table><tr><th>Rayon</th><th>Période</th><th class="n">Produits</th><th></th></tr>${Object.entries(D.rayons).flatMap(([k, r]) => Object.keys(r.periodes).sort().reverse().map(p => `<tr><td>${e(r.nom)}</td><td>${e(C.nomPeriode(p))}</td><td class="n">${r.periodes[p].length}</td><td class="n"><button data-suppr="${e(k)}" data-p="${p}">Retirer</button></td></tr>`)).join('')}</table>` : '<p class="gris">Rien pour l\'instant.</p>'}</div>
    <div class="bloc"><h2>Cadencier (facultatif)</h2><p>Une liste de produits commandables (Libellé, EAN ou ITM8, et si possible Famille, Sous-famille, Prix). Elle sert à proposer des remplaçants.</p><p><b>${D.cadencier.length}</b> produits chargés.</p><button id="cad">Charger un cadencier</button><input type="file" id="fcad" accept=".xlsx,.xls,.xlsm,.csv" hidden></div>`;
    const dz = $('#depot'); dz.ondragover = x => { x.preventDefault(); dz.classList.add('sur'); }; dz.ondragleave = () => dz.classList.remove('sur'); dz.ondrop = x => { x.preventDefault(); dz.classList.remove('sur'); importer([...x.dataTransfer.files]); };
    $('#ouvrir').onclick = () => $('#fichiers').click(); $('#fichiers').onchange = x => importer([...x.target.files]);
    $('#demo').onclick = demo; $('#cad').onclick = () => $('#fcad').click();
    $('#fcad').onchange = async x => { try { D.cadencier = C.lireCadencier(await lignesDe(x.target.files[0])); await enregistrer(); dire(`${D.cadencier.length} produits chargés.`); dessiner(); } catch (er) { dire(er.message, true); } };
  },
  diag(v) {
    const a = analyse(), t = a.total, nb = k => a.produits.filter(p => p.profil === k).length, b = a.balance, tot = b.assortiment + b.gestion;
    v.innerHTML = `<h1>${e(rayon().nom)} · ${e(C.nomPeriode(V.periode))}</h1>${C.finie(V.periode) ? '' : '<p class="gris">Période en cours : la rotation Mercalys est gardée jusqu\'à la fin de la période.</p>'}
    <div class="cartes"><div class="carte"><small>CA TTC</small><strong>${eur(t.ca)}</strong></div><div class="carte"><small>Casse (achat HT)</small><strong>${eur(t.casseHT)}</strong></div><div class="carte"><small>Casse / CA (vente TTC)</small><strong>${f2(t.taux)} %</strong></div><div class="carte"><small>Rentabilité</small><strong class="${t.rentab < 0 ? 'rouge' : 'vert'}">${eur(t.rentab)}</strong></div><div class="carte"><small>Gain si la casse baisse de ${f1(D.reglages.objectif)} %</small><strong>${eur(t.casseHT * D.reglages.objectif / 100)}</strong></div></div>
    <div class="bloc"><h2>D'où vient la casse ?</h2>${tot ? `<div class="barre"><div style="background:#c62828;width:${b.assortiment / tot * 100}%">Assortiment</div><div style="background:#00838f;width:${b.gestion / tot * 100}%">Gestion</div></div><p><b>Assortiment ${eur(b.assortiment)}</b> : produits mal adaptés au magasin. <b>Gestion ${eur(b.gestion)}</b> : commandes, rotation ou stockage. Priorité : <b>${b.assortiment >= b.gestion ? 'revoir l\'assortiment' : 'améliorer la gestion'}</b>.</p>` : '<p class="gris">Pas de casse rattachable à une cause.</p>'}</div>
    <div class="cartes">${Object.entries(C.PROFILS).map(([k, p]) => `<button class="carte ${V.profil === k ? 'actif' : ''}" style="--c:${p.couleur}" data-profil="${k}"><small>${p.nom}</small><strong>${nb(k)}</strong></button>`).join('')}</div>
    ${V.profil ? `<p><b>${C.PROFILS[V.profil].nom}.</b> ${C.PROFILS[V.profil].conseil}</p>` : ''}
    <div class="rang"><input id="texte" placeholder="Chercher un produit ou un code" value="${e(V.texte)}"><button id="xls">Exporter en Excel</button></div><div class="bloc" id="liste"></div>`;
    $('#texte').oninput = x => { V.texte = x.target.value; liste(a); }; $('#xls').onclick = () => exporter(a); liste(a);
  },
  compare(v) {
    const a = analyse();
    if (!a.aN1) { v.innerHTML = `<div class="bloc"><h1>N / N-1</h1><p>Importez aussi <b>${e(C.nomPeriode(C.anneeAvant(V.periode)))}</b> pour comparer.</p></div>`; return; }
    const av = C.analyser(hist(), C.anneeAvant(V.periode), D.reglages).total, l = [['CA TTC', 'ca'], ['Casse achat HT', 'casseHT'], ['Rentabilité', 'rentab']];
    const com = a.produits.filter(p => p.n1).map(p => ({ ...p, ec: p.rentab - p.n1.rentab })).sort((x, y) => x.ec - y.ec);
    v.innerHTML = `<h1>${e(C.nomPeriode(V.periode))} contre ${e(C.nomPeriode(C.anneeAvant(V.periode)))}</h1><div class="cartes">${l.map(([n, k]) => `<div class="carte"><small>${n}</small><strong>${eur(a.total[k])}</strong><small>avant : ${eur(av[k])}</small></div>`).join('')}<div class="carte"><small>Nouveaux produits</small><strong>${a.nouveaux}</strong></div><div class="carte"><small>Produits perdus</small><strong>${a.perdus.length}</strong></div></div>
    <div class="bloc"><h2>Les plus fortes baisses de rentabilité</h2><table><tr><th>Produit</th><th class="n">Ventes N</th><th class="n">N-1</th><th class="n">Casse N</th><th class="n">N-1</th><th class="n">Écart</th></tr>${com.filter(p => p.ec < 0).slice(0, 40).map(p => `<tr class="lien" data-fiche="${p.id}"><td>${e(p.nom)}</td><td class="n">${f1(p.ventes)}</td><td class="n">${f1(p.n1.ventes)}</td><td class="n">${eur(p.casseHT)}</td><td class="n">${eur(p.n1.casseHT)}</td><td class="n rouge">${eur(p.ec)}</td></tr>`).join('')}</table></div>
    <div class="bloc"><h2>Vendus l'an dernier, absents cette année</h2><table><tr><th>Produit</th><th class="n">Ventes N-1</th><th class="n">CA N-1</th><th class="n">Rentabilité N-1</th></tr>${a.perdus.slice(0, 80).map(p => `<tr><td>${e(p.nom)}</td><td class="n">${f1(p.ventes)}</td><td class="n">${eur(p.ca)}</td><td class="n">${eur(p.rentab)}</td></tr>`).join('')}</table></div>`;
  },
  evol(v) {
    const ps = Object.keys(hist()).filter(p => C.typeDe(p) === C.typeDe(V.periode)).sort(), pts = ps.map(p => { const s = k => hist()[p].reduce((x, q) => x + q[k], 0); return { p, ca: s('ca'), casse: s('casseHT'), rentab: s('rentab'), taux: s('ca') ? s('casseTTC') / s('ca') * 100 : 0 }; });
    v.innerHTML = `<h1>Évolution · ${e(rayon().nom)}</h1>${[['CA TTC (€)', 'ca', '#1565c0'], ['Casse achat HT (€)', 'casse', '#c62828'], ['Casse / CA (%)', 'taux', '#ef6c00'], ['Rentabilité (€)', 'rentab', '#2e7d32']].map(([n, k, c]) => `<div class="bloc"><h2>${n}</h2>${courbe(pts, k, c)}</div>`).join('')}`;
  },
  actions(v) {
    const A = D.actions.filter(a => a.rayon === V.rayon), cours = A.filter(a => a.etat === 'encours'), fait = A.filter(a => a.etat === 'fait'), so = l => l.reduce((s, a) => s + a.gain, 0);
    const ligne = a => `<tr><td><input type="checkbox" data-fait="${a.n}" ${a.etat === 'fait' ? 'checked' : ''} aria-label="Fait"></td><td>${e(a.nom)}${a.note ? `<br><small class="gris">${e(a.note)}</small>` : ''}</td><td>${C.ACTIONS[a.type][0]}${a.par ? `<br><small>par ${e(a.par.nom)}</small>` : ''}</td><td>${new Date(a.date).toLocaleDateString('fr-FR')}</td><td class="n">${eur(a.gain)}</td><td class="n"><button data-oter="${a.n}">Retirer</button></td></tr>`;
    v.innerHTML = `<h1>Actions</h1><div class="cartes"><div class="carte"><small>En cours</small><strong>${cours.length}</strong></div><div class="carte"><small>Terminées</small><strong>${fait.length} / ${A.length}</strong></div><div class="carte"><small>Économie estimée par mois (fait)</small><strong>${eur(so(fait))}</strong></div><div class="carte"><small>Économie estimée sur 12 mois (fait)</small><strong>${eur(so(fait) * 12)}</strong></div></div>
    <p class="gris">Estimation : casse moyenne par mois × 80 % (supprimer), 60 % (remplacer), 30 % (action commerciale) ou 0 % (casse exceptionnelle, observer, commander).</p>
    <div class="rang"><button id="lsup">LST à supprimer</button><button id="lcom">LST à commander</button><button id="feuille">Imprimer la feuille de remplacement</button></div>
    <div class="bloc"><table><tr><th>Fait</th><th>Produit</th><th>Action</th><th>Date</th><th class="n">Économie / mois</th><th></th></tr>${[...cours, ...fait].map(ligne).join('') || '<tr><td colspan="6" class="gris">Aucune action. Ouvrez un produit dans Diagnostic ou Scan.</td></tr>'}</table></div>`;
    $('#lsup').onclick = () => sortirLst('a-supprimer', cours.filter(a => ['supprimer', 'remplacer'].includes(a.type)));
    $('#lcom').onclick = () => sortirLst('a-commander', cours.flatMap(a => a.type === 'commander' ? [a] : a.type === 'remplacer' && a.par ? [a.par] : []));
    $('#feuille').onclick = () => feuille(cours.filter(a => ['supprimer', 'remplacer'].includes(a.type)));
  },
  scan(v) {
    v.innerHTML = `<h1>Scan</h1><p>Bipez un produit avec une douchette branchée au PC, ou tapez son code (EAN ou ITM8), puis Entrée. La recherche porte sur tous les rayons.</p><input class="scan" id="scan" inputmode="numeric" autocomplete="off" placeholder="Code">`;
    const s = $('#scan'); s.focus(); s.onkeydown = x => { if (x.key !== 'Enter') return; const k = s.value; s.value = ''; for (const r of [V.rayon, ...Object.keys(D.rayons).filter(y => y !== V.rayon)]) for (const p of Object.keys(D.rayons[r].periodes).sort().reverse()) { const q = C.chercher(k, D.rayons[r].periodes[p]); if (q) { if (r !== V.rayon || p !== V.periode) { V.rayon = r; V.periode = p; dessiner(); } return fiche(C.cleProduit(q)).then(() => $('#scan')?.focus()); } } dire('Produit inconnu : ' + k, true); };
  },
  reglages(v) {
    const r = D.reglages, n = (k, t, min, max) => `<p><label>${t}<br><input type="number" data-reg="${k}" min="${min}" max="${max}" value="${r[k]}"></label></p>`;
    v.innerHTML = `<h1>Réglages</h1><div class="bloc">${n('seuilRisque', 'Risque élevé à partir de ce % du colis perdu', 1, 100)}${n('seuilBoost', 'Peu de ventes : jusqu\'à ce nombre', 1, 50)}${n('lissage', 'Rotation : moyenne sur ce nombre de périodes (1 = la période seule)', 1, 12)}${n('objectif', 'Objectif de baisse de la casse (%)', 1, 100)}</div>
    <div class="bloc"><h2>Sauvegarde</h2><p>Tout est enregistré sur ce PC, et rien n'est envoyé sur Internet.</p><div class="rang"><button id="sauver">Télécharger une sauvegarde</button><button id="rest">Restaurer une sauvegarde</button><button id="vider">Tout effacer</button><input type="file" id="frest" accept=".json" hidden></div></div>
    <div class="bloc"><h2>Rayon affiché</h2>${rayon() ? `<div class="rang"><input id="nomr" value="${e(rayon().nom)}"><button id="renom">Renommer</button></div>` : '<p class="gris">Aucun.</p>'}</div>`;
    v.querySelectorAll('[data-reg]').forEach(i => i.onchange = () => { const x = Math.min(+i.max, Math.max(+i.min, +i.value || +i.min)); i.value = x; r[i.dataset.reg] = x; enregistrer(); });
    $('#sauver').onclick = () => telecharger(`casse-rayon-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(D), 'application/json'); $('#rest').onclick = () => $('#frest').click();
    $('#frest').onchange = async x => { try { const n = JSON.parse(await x.target.files[0].text()); if (n.version !== 1 || typeof n.rayons !== 'object' || !Array.isArray(n.actions)) throw 0; if (await confirmer('Remplacer toutes les données par cette sauvegarde ?', 'Remplacer')) { D = { ...VIDE(), ...n, reglages: { ...C.REGLAGES, ...n.reglages } }; await enregistrer(); dessiner(); } } catch { dire('Ce fichier n\'est pas une sauvegarde Casse-Rayon.', true); } };
    $('#vider').onclick = async () => { if (await confirmer('Effacer toutes les données de ce PC ?', 'Tout effacer')) { D = VIDE(); await enregistrer(); dessiner(); } };
    if ($('#renom')) $('#renom').onclick = async () => { const n = $('#nomr').value.trim(); if (n) { rayon().nom = n; await enregistrer(); dessiner(); } };
  }
};
function liste(a) {
  const q = C.net(V.texte), l = a.produits.filter(p => (!V.profil || p.profil === V.profil) && (!q || C.net(p.nom).includes(q) || p.ean.includes(q) || p.itm8.includes(q))).sort((x, y) => (typeof x[V.tri] === 'string' ? x[V.tri].localeCompare(y[V.tri]) : (x[V.tri] ?? -1) - (y[V.tri] ?? -1)) * V.sens);
  const th = (k, t, n = 1) => `<th ${n ? 'class="n"' : ''} data-tri="${k}">${t}${V.tri === k ? V.sens < 0 ? ' ↓' : ' ↑' : ''}</th>`;
  $('#liste').innerHTML = `<table><tr>${th('nom', 'Produit', 0)}${th('profil', 'Profil', 0)}${th('ventes', 'Ventes')}${th('casse', 'Casse')}${th('casseHT', 'Casse HT')}${th('rentab', 'Rentabilité')}${th('thPct', 'Colis perdu prévu')}</tr>${l.slice(0, 300).map(p => { const ac = actionDe(p.id); return `<tr class="lien" data-fiche="${p.id}"><td>${e(p.nom)}${ac ? ` <small class="vert">(${C.ACTIONS[ac.type][0]})</small>` : ''}</td><td>${puce(p.profil)}</td><td class="n">${f1(p.ventes)}</td><td class="n">${f1(p.casse)}</td><td class="n">${eur(p.casseHT)}</td><td class="n ${p.rentab < 0 ? 'rouge' : ''}">${eur(p.rentab)}</td><td class="n">${p.th === null ? '?' : f1(p.thPct) + ' %'}</td></tr>`; }).join('')}</table>${l.length > 300 ? `<p class="gris">300 premiers sur ${l.length}. Affinez la recherche, ou exportez en Excel pour tout voir.</p>` : ''}`;
}
function courbe(pts, k, c) {
  const W = 1000, H = 190, v = pts.map(p => p[k]), mn = Math.min(0, ...v), mx = Math.max(0, ...v) || 1, x = i => 70 + (pts.length < 2 ? 430 : i * 890 / (pts.length - 1)), y = n => 15 + (mx - n) / (mx - mn) * 135, pas = Math.ceil(pts.length / 12);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Courbe"><line x1="60" x2="980" y1="${y(0)}" y2="${y(0)}" stroke="#b9c3cf"/><polyline fill="none" stroke="${c}" stroke-width="3" points="${pts.map((p, i) => x(i) + ',' + y(p[k])).join(' ')}"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[k])}" r="5" fill="${c}"><title>${e(C.nomPeriode(p.p))} : ${f2(p[k])}</title></circle>${i % pas ? '' : `<text x="${x(i)}" y="182" font-size="12" text-anchor="middle">${p.p}</text>`}`).join('')}<text x="5" y="20" font-size="12">${f1(mx)}</text></svg>`;
}
async function lignesDe(fic) {
  const o = await fic.arrayBuffer(), b = new Uint8Array(o), xls = b[0] === 0xD0 && b[1] === 0xCF, zip = b[0] === 0x50 && b[1] === 0x4B;
  // Certains « .xls » sont en réalité du texte ou du XML : on regarde le contenu, pas l'extension.
  if (!xls && !zip) { let t = new TextDecoder('utf-8').decode(b); if (t.includes('�')) t = new TextDecoder('windows-1252').decode(b); if (!/^\s*</.test(t.replace(/^﻿/, ''))) return C.lireCsv(t); }
  let w; try { w = XLSX.read(b, { type: 'array' }); } catch { throw new Error('Classeur illisible ou protégé. Enregistrez-le depuis Excel au format .xlsx puis réessayez.'); }
  const s = w.Sheets[w.SheetNames[0]]; if (s['!ref']) { const r = XLSX.utils.decode_range(s['!ref']); r.s.r = 0; r.s.c = 0; s['!ref'] = XLSX.utils.encode_range(r); }
  return XLSX.utils.sheet_to_json(s, { header: 1, raw: true, defval: '', blankrows: true });
}
async function importer(fics) {
  let ok = 0;
  for (const fic of fics) {
    try {
      const r = C.lireTableau(await lignesDe(fic), fic.name), nom = r.rayon || fic.name.replace(/\.[^.]+$/, ''), seul = !r.multi, nb = r.periodes.reduce((s, p) => s + p.produits.length, 0), auj = new Date();
      const p0 = r.periodes[0].periode, t0 = p0 ? C.typeDe(p0) : 'mois', num = p0 ? +p0.slice(-2) : auj.getMonth() + 1, an = p0 ? +p0.slice(0, 4) : auj.getFullYear();
      const rep = await fenetre(`<h2>${e(fic.name)}</h2><p><b>${nb}</b> lignes de produits${r.multi ? `, <b>${r.periodes.length}</b> périodes` : ''}${r.pdv ? `, magasin ${e(r.pdv)}` : ''}.</p>${r.plage ? '<p class="rouge">Ce fichier additionne plusieurs périodes. Importez plutôt un fichier par mois ou par semaine : sinon les ventes par semaine seront fausses.</p>' : ''}${r.manque.length ? `<p class="rouge">Colonnes absentes : ${e(r.manque.map(k => ({ cdt: 'CDT achat', dlv: 'DLV', rotation: 'Rotation Vente', rentab: 'Rentabilité (remplacée par marge moins casse)' }[k])).join(', '))}.</p>` : ''}
      <p><label>Rayon<br><input id="irayon" size="45" value="${e(nom)}"></label></p>${seul ? `<div class="rang"><label>Type <select id="itype"><option value="mois">Mois</option><option value="semaine" ${t0 === 'semaine' ? 'selected' : ''}>Semaine</option></select></label><label>Numéro <input id="inum" type="number" min="1" max="53" value="${num}"></label><label>Année <input id="ian" type="number" min="2000" max="2100" value="${an}"></label></div>${p0 ? '' : '<p class="rouge">Période non trouvée dans le fichier : vérifiez-la ici.</p>'}` : ''}<div class="rang"><button class="fort" data-fin="oui" ${r.plage ? 'disabled' : ''}>Importer</button><button data-fin="">Passer ce fichier</button></div>`);
      if (rep !== 'oui') continue;
      const nr = $('#irayon').value.trim() || nom;
      if (seul) { r.periodes[0].periode = C.cle($('#itype').value, $('#ian').value, $('#inum').value); if (!r.periodes[0].periode) throw new Error('Période impossible.'); }
      let k = Object.keys(D.rayons).find(x => D.rayons[x].nom === nr); if (!k) { k = 'r' + Date.now().toString(36) + ok; D.rayons[k] = { nom: nr, pdv: r.pdv, periodes: {} }; }
      const deja = r.periodes.filter(p => D.rayons[k].periodes[p.periode]).length;
      for (const p of r.periodes) D.rayons[k].periodes[p.periode] = p.produits;
      V.rayon = k; V.periode = r.periodes.map(p => p.periode).sort().at(-1); await enregistrer(); ok++;
      dire(`Importé.${deja ? ` ${deja} période(s) déjà présente(s) remplacée(s).` : ''}`);
    } catch (er) { await fenetre(`<h2>${e(fic.name)}</h2><p class="rouge">${e(er.message)}</p><button data-fin="">Fermer</button>`); }
  }
  if (ok) V.ecran = 'diag'; dessiner();
}
async function fiche(id) {
  const p = analyse()?.produits.find(x => x.id === id); if (!p) return;
  const ac = actionDe(id), h = Object.keys(hist()).sort().reverse().map(q => [q, hist()[q].find(x => C.cleProduit(x) === id)]).filter(x => x[1]).slice(0, 12);
  const vus = new Map(); for (const r of Object.values(D.rayons)) for (const q of Object.keys(r.periodes).sort()) for (const x of r.periodes[q]) if (x.ean) vus.set(x.ean, x);
  const rem = D.cadencier.length ? C.remplacants(p, D.cadencier, new Set(analyse().produits.flatMap(x => [x.id, 'i' + x.itm8])), vus) : [];
  const rep = await fenetre(`<h2>${e(p.nom)} ${puce(p.profil)}</h2><p>${C.PROFILS[p.profil].conseil}</p><p class="gris">EAN ${e(p.ean || 'absent')} · ITM8 ${e(p.itm8 || 'absent')} · ${e(p.mode)}</p>
  <table><tr><th>Colis</th><td class="n">${f1(p.cdt)}</td><th>Durée de vie</th><td class="n">${f1(p.dlv)} jours</td></tr><tr><th>Rotation Mercalys</th><td class="n">${f1(p.rotM)} / sem.</td><th>Rotation réelle</th><td class="n">${p.reelle === null ? 'période en cours' : f1(p.reelle) + ' / sem.'}</td></tr><tr><th>Perte prévue (Mercalys)</th><td class="n">${p.thM === null ? '?' : f1(p.thM)}</td><th>Perte prévue (réelle)</th><td class="n"><b>${p.th === null ? '?' : f1(p.th)}</b></td></tr><tr><th>Marge</th><td class="n">${f1(p.marge)} %</td><th>Rentabilité</th><td class="n">${eur(p.rentab)}</td></tr>${p.saison === null ? '' : `<tr><th>Saison</th><td colspan="3">${p.saison >= 1.15 ? 'Pic de saison' : p.saison <= .85 ? 'Mois creux' : 'Stable'} (indice ${f2(p.saison)})</td></tr>`}</table>
  <h2>Historique</h2><table><tr><th>Période</th><th class="n">Ventes</th><th class="n">Casse</th><th class="n">Casse HT</th><th class="n">Rentabilité</th></tr>${h.map(([q, x]) => `<tr><td>${e(C.nomPeriode(q))}</td><td class="n">${f1(x.ventes)}</td><td class="n">${f1(x.casse)}</td><td class="n">${eur(x.casseHT)}</td><td class="n">${eur(x.rentab)}</td></tr>`).join('')}</table>
  <h2>Action</h2><div class="rang"><select id="atype">${Object.entries(C.ACTIONS).map(([k, x]) => `<option value="${k}" ${ac?.type === k ? 'selected' : ''}>${x[0]}</option>`).join('')}</select><input id="anote" size="30" maxlength="300" placeholder="Note" value="${e(ac?.note)}"></div>
  <p><label>Remplaçant<br><select id="apar"><option value="">Aucun</option>${rem.map((x, i) => `<option value="${i}" ${ac?.par && ac.par.ean === x.ean ? 'selected' : ''}>${e(x.nom)}${x.prix ? ' · ' + eur(x.prix) : ''}${x.deja ? ' · déjà vendu chez vous' : ''}${x.sous_ok ? '' : ' · d\'après le nom, à vérifier'}</option>`).join('')}<option value="main" ${ac?.par && !rem.some(x => x.ean === ac.par.ean) ? 'selected' : ''}>Saisir à la main</option></select></label> <input id="pnom" placeholder="Nom" value="${e(ac?.par?.nom)}"> <input id="pean" placeholder="EAN" value="${e(ac?.par?.ean)}"> <input id="pitm" placeholder="ITM8" value="${e(ac?.par?.itm8)}"></p>${D.cadencier.length ? '' : '<p class="gris">Chargez un cadencier pour avoir des propositions.</p>'}
  <div class="rang"><button class="fort" data-fin="oui">Enregistrer l'action</button><button data-fin="">Fermer</button></div>`, d => { const maj = () => ['#pnom', '#pean', '#pitm'].forEach(s => d.querySelector(s).hidden = d.querySelector('#apar').value !== 'main'); d.querySelector('#apar').onchange = maj; maj(); });
  if (rep !== 'oui') return;
  const type = $('#atype').value, i = $('#apar').value, src = i === 'main' ? { nom: $('#pnom').value.trim(), ean: C.code($('#pean').value), itm8: C.code($('#pitm').value) } : i === '' ? null : rem[i];
  const a = { n: ac?.n || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), rayon: V.rayon, id, nom: p.nom, ean: p.ean, itm8: p.itm8, type, note: $('#anote').value.trim(), date: ac?.date || new Date().toISOString(), etat: 'encours', gain: C.economie(hist(), id, type), par: type === 'remplacer' && src && (src.nom || src.ean || src.itm8) ? { nom: src.nom || src.ean || src.itm8, ean: src.ean, itm8: src.itm8 } : null };
  D.actions = [...D.actions.filter(x => x !== ac), a]; await enregistrer(); dire('Action enregistrée.'); dessiner();
}
function sortirLst(nom, produits) {
  if (!produits.length) return dire('Aucun produit pour ce fichier.', true);
  const r = C.lstProduits(produits); if (!r.texte) return dire('Aucun code ITM8 ni EAN.', true);
  telecharger(`${propre(rayon().nom)}-${nom}.LST`, r.texte);
  if (r.oublies.length) fenetre(`<h2>Fichier créé avec ${r.pris} produit(s)</h2><p class="rouge">${r.oublies.length} oublié(s), faute de code ${r.enEan ? 'EAN' : 'ITM8'} : ${e(r.oublies.map(x => x.nom).join(', '))}</p><button data-fin="">Fermer</button>`); else dire(`Fichier LST créé (${r.pris}, en ${r.enEan ? 'EAN' : 'ITM8'}).`);
}
function barres(v) { const b = C.ean13(v); return (b ? `<svg width="190" height="46" viewBox="0 0 95 23" preserveAspectRatio="none">${[...b].map((x, i) => x === '1' ? `<rect x="${i}" width="1" height="23"/>` : '').join('')}</svg><br>` : '') + e(v || ''); }
function feuille(l) {
  if (!l.length) return dire('Aucun produit à supprimer ou à remplacer.', true);
  $('#impression').innerHTML = `<h1>${e(rayon().nom)} · à retirer et à remplacer</h1><p>${new Date().toLocaleDateString('fr-FR')}</p><table><tr><th>À retirer</th><th>Remplaçant</th><th>Fait</th></tr>${l.map(a => `<tr><td><b>${e(a.nom)}</b><br>${barres(a.ean)}</td><td>${a.par ? `<b>${e(a.par.nom)}</b><br>${barres(a.par.ean)}` : 'Aucun'}</td><td style="font-size:26px">☐</td></tr>`).join('')}</table>`; window.print();
}
function exporter(a) {
  const w = XLSX.utils.book_new(), n = x => Math.round(x * 100) / 100;
  XLSX.utils.book_append_sheet(w, XLSX.utils.json_to_sheet(a.produits.map(p => ({ ITM8: p.itm8, EAN: p.ean, 'Libellé': p.nom, Profil: C.PROFILS[p.profil].nom, 'Ventes': p.ventes, 'CA TTC': n(p.ca), 'Casse': p.casse, 'Casse HT': n(p.casseHT), 'Rentabilité': n(p.rentab), Colis: p.cdt, DLV: p.dlv, 'Rotation Mercalys': n(p.rotM), 'Rotation réelle': p.reelle === null ? '' : n(p.reelle), 'Casse prévue': p.th === null ? '' : n(p.th), Conseil: C.PROFILS[p.profil].conseil }))), 'Produits');
  telecharger(`${propre(rayon().nom)}-${V.periode}.xlsx`, XLSX.write(w, { type: 'array', bookType: 'xlsx' }), 'application/octet-stream');
}
async function demo() {
  const per = {}, noms = ['SALADE COLESLAW 500G', 'CAROTTES RAPEES 300G', 'PIZZA ROYALE 400G', 'HOUMOUS 200G', 'SALADE PIEMONTAISE 1KG', 'QUICHE LORRAINE 400G', 'TARAMA 100G', 'NEMS POULET X4', 'JAMBON BLANC 4T', 'RACLETTE 400G'], d = new Date();
  for (let m = 1; m <= 14; m++) { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth() - m, 1)), p = C.cle('mois', x.getUTCFullYear(), x.getUTCMonth() + 1); per[p] = noms.map((nom, i) => { const v = i === 0 ? 8 : 12 + (i * 37 + m * 11) % 70, c = [6, 0, 4, 0, 2, 0, 3, 0, 5, 0][i], ca = v * (2 + i * .4), valMarge = ca * .25; return { ean: String(300000000000 + i) + '0', itm8: String(1000 + i), nom, mode: i === 7 ? 'Réappro' : 'Assortiment', reappro: i === 7, cdt: 6 + i % 3, rotM: 5 + i, dlv: 7 + i * 2, ventes: v, ca, valMarge, marge: 25, casse: c, casseHT: c * 2.1, casseTTC: c * 3, rentab: i === 0 ? -7.2 : valMarge - c * 2.1 }; }); }
  D.rayons.demo = { nom: 'EXEMPLE Traiteur', pdv: '', periodes: per }; V.rayon = 'demo'; V.periode = Object.keys(per).sort().at(-1); V.ecran = 'diag'; await enregistrer(); dessiner();
}
document.addEventListener('click', async x => {
  const t = x.target.closest('[data-ecran],[data-profil],[data-tri],[data-fiche],[data-suppr],[data-oter],[data-fait]'); if (!t) return; const d = t.dataset;
  if (d.ecran) { V.ecran = d.ecran; dessiner(); }
  else if (d.profil) { V.profil = V.profil === d.profil ? '' : d.profil; const y = scrollY; dessiner(); scrollTo(0, y); }
  else if (d.tri) { V.sens = V.tri === d.tri ? -V.sens : -1; V.tri = d.tri; liste(analyse()); }
  else if (d.fiche) fiche(d.fiche);
  else if (d.suppr) { if (await confirmer('Retirer cette période ?', 'Retirer')) { delete D.rayons[d.suppr].periodes[d.p]; if (!Object.keys(D.rayons[d.suppr].periodes).length) { delete D.rayons[d.suppr]; D.actions = D.actions.filter(a => a.rayon !== d.suppr); } await enregistrer(); dessiner(); } }
  else if (d.oter) { D.actions = D.actions.filter(a => a.n !== d.oter); await enregistrer(); dessiner(); }
  else if (d.fait) { D.actions.find(a => a.n === d.fait).etat = t.checked ? 'fait' : 'encours'; await enregistrer(); dessiner(); }
});
$('#rayon').onchange = x => { V.rayon = x.target.value; V.periode = ''; dessiner(); }; $('#periode').onchange = x => { V.periode = x.target.value; dessiner(); };
// Un fichier lâché à côté de la zone ne doit pas remplacer la page.
for (const n of ['dragover', 'drop']) addEventListener(n, x => x.preventDefault());
(async () => {
  try { const r = await fetch('/api/donnees', { headers: { 'X-Jeton': jeton } }); if (!r.ok) throw 0; const t = await r.text(); if (t) { const n = JSON.parse(t); D = { ...VIDE(), ...n, reglages: { ...C.REGLAGES, ...n.reglages } }; } }
  catch { $('#vue').innerHTML = '<div class="bloc"><h1>Données illisibles</h1><p>Fermez cette fenêtre et relancez Casse-Rayon. Rien n\'a été effacé.</p></div>'; return; }
  // Cette liaison reste ouverte tant que la fenêtre l'est : l'exe s'arrête tout seul après la fermeture.
  new EventSource('/api/vie?j=' + encodeURIComponent(jeton)); if (Object.keys(D.rayons).length) V.ecran = 'diag'; dessiner();
})();
