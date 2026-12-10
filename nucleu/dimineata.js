'use strict';
// Rândurile de dimineață ale unui om (docs/memoria-organizatiei.md §1, principiile 4 și 8; §3, §4, §6, §7, §9): ce are
// de închis cu un cuvânt și ce are de aflat, din toate organizațiile lui de pe calculator, plus „Țin de <organizație>”
// din locul lui personal. Nimic nu așteaptă omul într-un loc pe unde el nu trece: rândurile ajung în mesajul de
// dimineață (procesul `dimineata`) sau, la cine nu-l are, la prima sesiune a zilei în organizație, la „ale tale”.
//
// De închis cu un cuvânt:
//   contrazicere            două vorbe diferite de care el e responsabilul (observația scrisă de somn, §4): cele două
//                           vorbe cu oamenii lor, recomandarea agentului cu motivul, alegerile; se închide în Jurnal
//   constatările verificării săptămânale care sunt ale lui (`verificare-memorie.js`): pagina veche („E tot așa” /
//                           „Nu mai e așa”), nota de reverificat (la fel), restul cu „am văzut”
// De aflat, cu „am văzut”:
//   observatie-inchisa      o observație scrisă de el (sau de agentul rolului lui), ori una cu vorba lui, s-a închis:
//                           cine, cum (§9: „cine a scris-o află ce s-a făcut cu ea”)
//   de-anuntat              vorba lui n-a rămas: a rămas a responsabilului (nota somnului, §4)
//
// Ce n-a primit răspuns nu se repetă rând cu rând: cele din zilele trecute (`din` înaintea lui `deLa`, implicit azi)
// fac un singur rând adunat pe organizație. Ce se mai arată se socotește din ce există acum (o pagină reînnoită nu mai
// e veche, o observație închisă nu mai e de hotărât); „am văzut” se ține în `memorie/dimineata/<om>.json` al
// organizației, scris doar pentru omul acela. Nu se face niciun task.
//
//   dimineata(loc, { om, numeOm, deLa, zi })            forma de mai jos (`consolidare.js dimineata --json`)
//   raspunde(loc, cheie, alegere, { om, organizatie })  închiderea unui rând cu un cuvânt, în locul organizației, din
//                                                      orice loc al omului (`consolidare.js raspunde`)
//   laPornire(loc, om)                                 rândurile omului fără procesul dimineții, la prima sesiune a zilei

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { cale, ziLocala, felulLocului, locPersonal, dateLoc } = require('./structura');
const { frontmatter } = require('./yaml');
const { MARGINI } = require('./trepte');
const note = require('./note');
const C = require('./caiet');
const K = require('./cunoastere');
const S = require('./sursa-somnului');
const V = require('./verificare-memorie');
const { slug } = require('./om');

const AM_VAZUT = 'am văzut';
const E_TOT_ASA = 'E tot așa';
const NU_MAI_E = 'Nu mai e așa';
const DE_AFLAT = ['observatie-inchisa', 'de-anuntat'];
const PROGRAM = path.resolve(__dirname, '..').split(path.sep).join('/');

const eroare = (cod, mesaj) => Object.assign(new Error(mesaj), { cod });
const incearca = (fn, implicit) => { try { return fn(); } catch { return implicit; } };
const ziUTC = (s) => Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`);
const plusZile = (z, n) => new Date(ziUTC(z) + n * 864e5).toISOString().slice(0, 10);
const zileIntre = (a, b) => Math.round((ziUTC(b) - ziUTC(a)) / 864e5);
const prenume = (n) => String(n || '').split(/\s+/)[0];
const mare = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

// ---------- „Am văzut” ----------

function citesteVazut(loc, om) {
  try { const v = JSON.parse(fs.readFileSync(path.join(loc, cale.vazutDimineata(om)), 'utf8')).vazut; return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}

// Cheile locale închise, cu ziua; cele mai vechi de 120 de zile ies (cheile verificării au săptămâna în ele).
function marcheazaVazut(loc, om, chei, zi) {
  const v = citesteVazut(loc, om);
  for (const k of chei) v[k] = zi;
  for (const [k, z] of Object.entries(v)) if (zileIntre(z, zi) > 120) delete v[k];
  const rel = cale.vazutDimineata(om);
  const abs = path.join(loc, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(`${abs}.tmp`, `${JSON.stringify({ vazut: v }, null, 1)}\n`);
  fs.renameSync(`${abs}.tmp`, abs);
  return rel;
}

// ---------- Rândurile dintr-o organizație ----------

function numele(loc) {
  const m = new Map(S.membrii(loc).filter((x) => x && x.id).map((x) => [String(x.id), x.nume ? String(x.nume) : String(x.id)]));
  return (id) => m.get(String(id).replace(/^(om|asistent):/, '')) || String(id).replace(/^[a-z]+:/, '');
}

const ziObservatiei = (o) => [o.id.slice(0, 10), ...o.adaugari.map((a) => (a.la ? ziLocala(new Date(a.la)) : null))].filter(Boolean).sort().pop();

// Cum s-a închis o observație, pe scurt: „Ilinca a ales „…””, „Ilinca a făcut din ea un task”.
function cum(o, cine) {
  const unde = o.sesiuneJurnal ? ', la sesiunea de Jurnal' : '';
  if (o.alegere) return `${cine} a ales „${o.alegere}”${unde}`;
  const u = { ajustare: 'a schimbat modelul după ea', task: 'a făcut din ea un task', proiect: 'a făcut din ea un proiect', strategie: 'a dus-o la strategie', nimic: 'a închis-o fără urmare' }[o.urmare] || 'a închis-o';
  return `${cine} ${u}${unde}${o.lamurire ? `: ${note.scurt(o.lamurire, 120)}` : ''}`;
}

const alegeriPe = (fel) => (['pagina-veche', 'nota-de-reverificat'].includes(fel) ? [E_TOT_ASA, NU_MAI_E] : [AM_VAZUT]);

// Toate rândurile deschise ale unui membru într-o organizație, cu cheia locală, fără cele văzute: [rând].
function randuriOrganizatie(loc, membru, { zi = ziLocala() } = {}) {
  const J = require('./jurnal');
  const R = require('./responsabil');
  const m = membru.id;
  const nume = numele(loc);
  const vazut = citesteVazut(loc, m);
  const out = [];

  // 1. contrazicerile de care răspunde (§4)
  for (const o of incearca(() => J.lista(loc, { stare: J.STARI_DESCHISE }), [])) {
    if (o.vorbe.length < 2 || o.alegeri.length < 2) continue;
    if (!incearca(() => R.cine(loc, o.despre).seOcupa.oameni.includes(m), false)) continue;
    const agent = /^rol:(.+)$/.exec(String(o.de || ''));
    out.push({
      cheie: `contrazicere:${o.id}`, fel: 'contrazicere', subiect: `observatie:${o.id}`, titlu: mare(o.subiect || 'două vorbe diferite'),
      text: `${mare(o.subiect || 'Două vorbe diferite')}: ${o.vorbe.map((v) => `${prenume(nume(v.om))} a spus „${note.scurt(v.text, 120)}”`).join(', ')}.`,
      detaliu: `${agent ? `Spuse agentului rolului ${agent[1]}; ` : ''}${o.despre ? `despre ${o.despre}, ` : ''}de care răspunzi tu. Rămân amândouă până alegi.`,
      din: ziObservatiei(o), observatie: o.id, vorbe: o.vorbe.map((v) => ({ om: v.om, nume: nume(v.om), text: v.text })),
      alegeri: o.alegeri, recomandare: o.recomandare || null, motiv: o.motiv || null,
    });
  }

  // 2. constatările ultimei verificări care sunt ale lui și se mai țin
  const semn = V.citesteSemn(loc);
  for (const c of (semn && semn.constatari) || []) {
    if (!Array.isArray(c.oameni) || !c.oameni.includes(m) || !V.tineInca(loc, c, zi)) continue;
    const alLui = c.proprietar && /^rol:/.test(c.proprietar) ? ` E a ta, prin rolul ${c.proprietar.slice(4)}.` : c.proprietar ? ' E a ta.' : '';
    const { oameni: _o, cheie, fel, subiect, text, detaliu, din, titlu, ...rest } = c;
    out.push({ cheie, fel, subiect, titlu: null, text, detaliu: `${detaliu || ''}${alLui}`.trim(), din, ...rest, ...(titlu ? { titluPagina: titlu } : {}), alegeri: alegeriPe(fel), recomandare: null, motiv: null });
  }

  // 3. de aflat: observațiile lui închise (sau cu vorba lui), vorba lui care n-a rămas
  const de = `${plusZile(zi, -MARGINI.zileDeAflat)}T00:00:00Z`;
  const roluri = new Set();
  const alRolului = (r) => { if (!roluri.has(`?${r}`)) { roluri.add(`?${r}`); if (incearca(() => require('./model').titulari(loc, r).includes(m), false)) roluri.add(r); } return roluri.has(r); };
  const alLui = (a) => { const x = /^(om|asistent|rol):(.+)$/.exec(String(a || '')); return !!x && (x[1] === 'rol' ? alRolului(x[2]) : x[2] === m); };
  for (const o of incearca(() => J.inchiseDupa(loc, de), [])) {
    if (o.inchisaDe === `om:${m}`) continue;
    const autor = J.autori(o).some(alLui);
    const vorba = o.vorbe.find((v) => v.om === m);
    if (!autor && !vorba) continue;
    const cine = prenume(nume(o.inchisaDe || ''));
    const titlu = note.scurt(o.subiect || o.text, 100);
    let ta = '';
    if (vorba && o.alegere) ta = o.alegere === require('./somn').alegereaOmului({ nume: nume(m) }) ? ' Vorba ta rămâne.' : o.alegere === require('./somn').AMANDOUA ? ' Rămân amândouă, fiecare la cazul ei.' : ' Vorba ta trece în istoric.';
    out.push({
      cheie: `inchisa:${o.id}`, fel: 'observatie-inchisa', subiect: `observatie:${o.id}`, titlu: mare(titlu),
      // un singur punct la capăt, și când lămurirea se termină cu el (raportul 93)
      text: `${autor ? `Observația ta „${mare(titlu)}”` : `„${mare(titlu)}”`} s-a închis: ${cum(o, cine).replace(/[.\s]+$/, '')}${/…$/.test(cum(o, cine)) ? '' : '.'}${ta}`, detaliu: null,
      // o închidere de ziua e de aflat în dimineața de după (și, dacă omul se uită, chiar în ziua ei)
      din: plusZile(ziLocala(new Date(o.inchisaLa)), 1), observatie: o.id, alegere: o.alegere || null, urmare: o.urmare || null,
      alegeri: [AM_VAZUT], recomandare: null, motiv: null,
    });
  }
  for (const x of incearca(() => require('./somn').deAnuntat(loc, { de: plusZile(zi, -MARGINI.zileDeAflat), pana: zi }), []).filter((y) => y.om === m)) {
    out.push({
      cheie: `anuntat:${x.data}:${crypto.createHash('sha256').update(x.text).digest('hex').slice(0, 8)}`, fel: 'de-anuntat', subiect: `anuntat:${x.data}`, titlu: null,
      text: x.text, detaliu: null, din: x.data, alegeri: [AM_VAZUT], recomandare: null, motiv: null,
    });
  }
  return out.filter((r) => !vazut[r.cheie]);
}

// ---------- Omul și organizațiile lui ----------

function locurile(loc, { om = null, numeOm = null } = {}) {
  const P = felulLocului(loc) === 'personal' ? loc : locPersonal(loc);
  const personal = fs.existsSync(path.join(P, 'loc.yaml')) ? P : null;
  let eu = om ? { id: String(om), nume: numeOm ? String(numeOm) : null } : null;
  if (!eu && personal) eu = S.omulLocului(personal);
  if (!eu && felulLocului(loc) !== 'personal') { const x = require('./om').omulDeAici(loc); eu = { id: x.om, nume: x.numeOm }; }
  if (!eu) throw eroare('validare', 'Spune omul: --om <id>.');
  const numeleDin = (l) => { const x = S.membrii(l).find((y) => y && String(y.id) === eu.id); return x && x.nume ? String(x.nume) : null; };
  if (!eu.nume && felulLocului(loc) !== 'personal') eu.nume = numeleDin(loc);
  const alLocului = personal ? S.omulLocului(personal) : null;
  if (!eu.nume && alLocului && alLocului.id === eu.id) eu.nume = alLocului.nume;
  // „Țin de” stă în locul personal al omului: doar când locul personal de pe calculator e chiar al lui
  const alLui = Boolean(alLocului && (alLocului.id === eu.id || (eu.nume && slug(alLocului.nume) === slug(eu.nume))));
  const orgs = personal ? S.organizatiileOmului(personal, { om: eu.id, numeOm: eu.nume }) : [];
  if (!eu.nume && orgs.length) eu.nume = orgs[0].membru.nume;
  if (felulLocului(loc) !== 'personal' && fs.existsSync(path.join(loc, 'loc.yaml')) && !orgs.some((o) => path.resolve(o.loc) === path.resolve(loc))) {
    const m = S.membrii(loc).find((x) => x && x.id && (String(x.id) === eu.id || (eu.nume && x.nume && slug(String(x.nume)) === slug(eu.nume))));
    if (m) orgs.push({ id: path.basename(loc), nume: String(dateLoc(loc).nume || path.basename(loc)), loc, membru: { id: String(m.id), nume: m.nume ? String(m.nume) : String(m.id) } });
  }
  return { personal: alLui ? personal : null, eu, orgs };
}

const comanda = (cheie, alegere) => `node "${PROGRAM}/consolidare.js" raspunde ${cheie} "${alegere}"`;

// Rândul cu cheia lui întreagă (`<organizație>:<cheia locală>`), organizația, „nou” și comenzile de închidere.
function completeaza(r, org, prag) {
  const cheie = `${org.id}:${r.cheie}`;
  return {
    ...r, cheie, cheieLocala: r.cheie, felul: DE_AFLAT.includes(r.fel) ? 'de-aflat' : 'de-inchis', organizatie: org.id, numeOrganizatie: org.nume,
    nou: String(r.din || '') >= prag, comenzi: Object.fromEntries(r.alegeri.map((a) => [a, comanda(cheie, a)])),
  };
}

function titluSubiect(loc, subiect, r) {
  if (r.titlu) return r.titlu;
  const [fel, id] = [subiect.split(':')[0], subiect.slice(subiect.indexOf(':') + 1)];
  if (fel === 'pagina') return `Pagina „${(incearca(() => K.antet(loc, id), null) || {}).titlu || id}”`;
  if (fel === 'caiet') return `Caietul rolului ${id}`;
  return { regulamentul: 'Regulamentul', 'observatii-vechi': 'Observațiile vechi', pornirea: 'Pornirea sesiunilor' }[subiect] || mare(subiect);
}

// Rândurile noi de închis, adunate pe subiect, în ordinea organizațiilor: [{ organizatie, numeOrganizatie, subiect, titlu, randuri }].
function peSubiect(randuri, orgs) {
  const out = [];
  for (const r of randuri) {
    let g = out.find((x) => x.organizatie === r.organizatie && x.subiect === r.subiect);
    if (!g) {
      const org = orgs.find((o) => o.id === r.organizatie);
      g = { organizatie: r.organizatie, numeOrganizatie: r.numeOrganizatie, subiect: r.subiect, titlu: titluSubiect(org.loc, r.subiect, r), randuri: [] };
      out.push(g);
    }
    g.randuri.push(r);
  }
  // contrazicerile întâi: sunt hotărâri pe care le așteaptă alții
  return out.sort((a, b) => Number(b.randuri.some((r) => r.fel === 'contrazicere')) - Number(a.randuri.some((r) => r.fel === 'contrazicere')));
}

const randAdunat = (n, org) => (n === 1 ? `Un lucru din ${org} așteaptă un cuvânt de la tine, din zilele trecute` : `${n}${n % 100 >= 20 || n % 100 === 0 ? ' de' : ''} lucruri din ${org} așteaptă un cuvânt de la tine, din zilele trecute`);

function toateRandurile(orgs, { zi, prag }) {
  return orgs.flatMap((org) => randuriOrganizatie(org.loc, org.membru, { zi }).map((r) => completeaza(r, org, prag)));
}

function dimineata(loc, { om = null, numeOm = null, deLa = null, zi = ziLocala() } = {}) {
  const { personal, eu, orgs } = locurile(loc, { om, numeOm });
  const prag = deLa || zi;
  const toate = toateRandurile(orgs, { zi, prag });
  const noi = toate.filter((r) => r.nou);
  const deInchis = peSubiect(noi.filter((r) => r.felul === 'de-inchis'), orgs);
  const deAflat = noi.filter((r) => r.felul === 'de-aflat');
  const adunate = orgs.map((org) => {
    const v = toate.filter((r) => !r.nou && r.organizatie === org.id);
    return v.length ? { organizatie: org.id, numeOrganizatie: org.nume, n: v.length, text: randAdunat(v.length, org.nume), chei: v.map((r) => r.cheie), randuri: v } : null;
  }).filter(Boolean);
  const tinDe = personal ? require('./tin-de').lista(personal, { deLa: prag }) : null;
  const n = { deInchis: deInchis.reduce((a, g) => a + g.randuri.length, 0), deAflat: deAflat.length, adunate: adunate.reduce((a, x) => a + x.n, 0), tinDe: tinDe ? tinDe.nehotarate : 0 };
  return { om: { id: eu.id, nume: eu.nume || eu.id }, zi, deLa: prag, organizatii: orgs.map((o) => ({ id: o.id, nume: o.nume, membru: o.membru })), deInchis, deAflat, adunate, tinDe, n };
}

// ---------- Închiderea cu un cuvânt ----------

function alegereaDin(r, v) {
  const s = String(v == null ? '' : v).trim();
  const n = /^\d{1,2}$/.test(s) ? Number(s) : null;
  const gasita = n ? r.alegeri[n - 1] : r.alegeri.find((x) => note.fara(x) === note.fara(s));
  if (!gasita) throw eroare('validare', `La „${r.cheie}” alegi una din: ${r.alegeri.map((x, i) => `${i + 1}. „${x}”`).join(', ')}; nu „${s}”.`);
  return gasita;
}

const radacinaNotei = (unde) => (unde.fel === 'pagina' ? K.RADACINA : unde.rol);

function aplica(org, r, ales, { zi }) {
  const loc = org.loc;
  const m = org.membru.id;
  const de = `om:${m}`;
  if (r.fel === 'contrazicere') {
    const o = require('./jurnal').inchide(loc, r.observatie, { alegere: ales }, { de });
    const altii = r.vorbe.map((v) => prenume(v.nume)).filter((x) => x !== prenume(org.membru.nume)).join(' și ') || 'ceilalți';
    const cum_ = ales === require('./somn').AMANDOUA ? 'Rămân amândouă, fiecare la cazul ei' : 'Somnul o aplică la noapte: vorba aleasă rămâne, cealaltă trece în istoric';
    return { cai: [o.cale], text: `Închis: „${ales}”. ${cum_}; ${altii} află dimineața.` };
  }
  // un rând al verificării, odată răspuns, nu mai revine din aceeași verificare, orice ar arăta acum
  const vazut = (chei = []) => marcheazaVazut(loc, m, [r.cheieLocala, ...chei], zi);
  if (r.fel === 'pagina-veche' && ales === E_TOT_ASA) {
    K.reinnoieste(loc, r.pagina, zi, { de });
    K.faCuprins(loc, { zi });
    return { cai: [K.RADACINA.caleParte(r.pagina), K.CUPRINS, vazut()], text: `Pagina „${r.titluPagina || r.pagina}” e verificată de tine azi; următoarea verificare, până pe ${K.termen(loc, r.pagina)}.` };
  }
  if (r.fel === 'pagina-veche') {
    for (const n of C.citesteParte(loc, K.RADACINA, r.pagina).note) { const { rand: _r, ...x } = n; if (!x.deReverificat) C.scrieNota(loc, K.RADACINA, r.pagina, { ...x, deReverificat: true }); }
    const prop = (K.antet(loc, r.pagina) || {}).proprietar || '';
    const cu = /^rol:(.+)$/.exec(prop);
    // notele paginii sunt acum toate de reverificat: rândurile lor din aceeași verificare nu mai întreabă nimic
    const aleNotelor = ((V.citesteSemn(loc) || {}).constatari || []).filter((c) => c.fel === 'nota-de-reverificat' && c.unde && c.unde.fel === 'pagina' && c.unde.parte === r.pagina).map((c) => c.cheie);
    return {
      cai: [K.RADACINA.caleParte(r.pagina), vazut(aleNotelor)],
      text: `Notele paginii „${r.titluPagina || r.pagina}” sunt acum „de reverificat”, iar pagina rămâne veche. Se deschide o discuție în ${org.nume}${cu ? `, cu agentul rolului ${cu[1]}` : ''}: spui ce s-a schimbat; faptul nou merge în notele zilei, iar somnul îl pune în locul celui vechi.`,
    };
  }
  if (r.fel === 'nota-de-reverificat') {
    const rad = radacinaNotei(r.unde);
    const n = C.citesteParte(loc, rad, r.unde.parte).note.find((x) => x.nume === r.nota);
    if (!n) throw eroare('inexistent', `Nota „${r.nota}” nu mai e ${r.unde.fel === 'pagina' ? `pe pagina „${r.unde.parte}”` : `în caietul rolului ${r.unde.rol}`}.`);
    const { rand: _r, ...x } = n;
    if (ales === E_TOT_ASA) {
      C.scrieNota(loc, rad, r.unde.parte, { ...x, deReverificat: false, intariri: (x.intariri || 1) + 1, ultima: [x.ultima, zi].filter(Boolean).sort().pop(), alte: [...(x.alte || []).filter((a) => !/^verificat de /.test(note.fara(a))), `verificat de ${de} ${zi}`] });
      return { cai: [C.caleParte(rad, r.unde.parte), vazut()], text: `Nota „${note.scurt(x.text, 100)}” e întărită, cu vorba ta; nu mai e de reverificat.` };
    }
    const an = zi.slice(0, 4);
    C.scrieNota(loc, rad, `istoric/${an}`, { ...x, deReverificat: false, alte: [...(x.alte || []).filter((a) => !/^retras/.test(note.fara(a))), `retras ${zi}`] });
    C.scoateNote(loc, rad, r.unde.parte, r.nota);
    return { cai: [C.caleParte(rad, r.unde.parte), C.caleParte(rad, `istoric/${an}`), vazut()], text: `Nota „${note.scurt(x.text, 100)}” e retrasă. Ce e acum spui într-o discuție în ${org.nume}; somnul scrie faptul nou.` };
  }
  return { cai: [vazut()], text: `Văzut: ${note.scurt(r.text, 120)}` };
}

function salveaza(loc, mesaj, cai, om) {
  const S2 = require('./sincronizare');
  const r = { salvat: false, sincronizare: null };
  try { r.salvat = S2.salveazaCai(loc, mesaj, cai); } catch (e) { r.eroare = e.message; }
  if (r.salvat) { try { r.sincronizare = S2.sincronizeaza(loc, { om: om || 'necunoscut', cuSalvare: false }).rezultat; } catch (e) { r.sincronizare = 'eroare'; r.eroare = e.message; } }
  return r;
}

// Închide un rând (sau, cu `toate` și „am văzut”, toate cele care se închid așa), în organizația lui. Scrierea se
// comite și se sincronizează pe drumul obișnuit al programului. → { cheie, facute: [{ cheie, fel, alegere, text }], organizatii }
function raspunde(loc, cheie, alegere, { om = null, numeOm = null, organizatie = null, zi = ziLocala(), salvare = true } = {}) {
  const { orgs } = locurile(loc, { om, numeOm });
  const toate = toateRandurile(orgs, { zi, prag: zi });
  let alese;
  if (cheie === 'toate') {
    if (note.fara(alegere) !== note.fara(AM_VAZUT)) throw eroare('validare', '„toate” se închid doar cu „am văzut”; celelalte, fiecare cu alegerea ei.');
    alese = toate.filter((r) => r.alegeri.length === 1 && r.alegeri[0] === AM_VAZUT && (!organizatie || r.organizatie === organizatie));
  } else {
    const r = toate.find((x) => x.cheie === cheie);
    if (!r) throw eroare('inexistent', `„${cheie}” nu e un rând deschis al tău: e închis deja sau nu se mai ține.`);
    alese = [r];
  }
  const facute = [];
  const cai = new Map();
  for (const r of alese) {
    const org = orgs.find((o) => o.id === r.organizatie);
    const ales = alegereaDin(r, alegere);
    const f = aplica(org, r, ales, { zi });
    facute.push({ cheie: r.cheie, fel: r.fel, alegere: ales, text: f.text });
    if (!cai.has(org.id)) cai.set(org.id, new Set());
    for (const c of f.cai) cai.get(org.id).add(c);
  }
  const organizatii = [];
  for (const [id, set] of cai) {
    const org = orgs.find((o) => o.id === id);
    const n = facute.filter((x) => x.cheie.startsWith(`${id}:`)).length;
    organizatii.push({ id, nume: org.nume, ...(salvare ? salveaza(org.loc, `Dimineața: ${n === 1 ? 'un rând închis' : `${n} rânduri închise`} de ${org.membru.nume}`, [...set], org.membru.id) : {}) });
  }
  return { cheie, facute, organizatii };
}

// ---------- La pornire, pentru cine nu are procesul dimineții ----------

function areDimineata(personal) {
  const t = incearca(() => fs.readFileSync(path.join(personal, cale.proces('dimineata')), 'utf8'), null);
  if (t == null) return false;
  return !['pauza', 'oprit'].includes(String(frontmatter(t).date.stare || 'activ'));
}

const SEMN_PORNIRE = (loc) => path.join(loc, '.git', 'founderos-dimineata.json');

// Rândurile omului de la calculator, într-o organizație, la prima sesiune a zilei, dacă nu are procesul dimineții în
// locul lui personal. Contrazicerile și „de anunțat” le spune deja „ale tale” (`stare.aleTale`); aici, restul.
// Ziua se ține local, în `.git/`, ca la propunerea copiei: a doua sesiune a zilei tace. → [rând]
function laPornire(loc, om, { zi = ziLocala(), marcheaza = true } = {}) {
  if (felulLocului(loc) === 'personal' || !om) return [];
  const m = S.membrii(loc).find((x) => x && String(x.id) === String(om));
  if (!m) return [];
  if (areDimineata(locPersonal(loc))) return [];
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SEMN_PORNIRE(loc), 'utf8')) || {}; } catch { s = {}; }
  if (s[om] === zi) return [];
  const org = { id: path.basename(loc), nume: String(dateLoc(loc).nume || path.basename(loc)), loc, membru: { id: String(m.id), nume: m.nume ? String(m.nume) : String(m.id) } };
  const randuri = randuriOrganizatie(loc, org.membru, { zi }).filter((r) => !['contrazicere', 'de-anuntat'].includes(r.fel)).map((r) => completeaza(r, org, zi));
  if (marcheaza && randuri.length && fs.existsSync(path.join(loc, '.git'))) { s[om] = zi; incearca(() => fs.writeFileSync(SEMN_PORNIRE(loc), JSON.stringify(s)), null); }
  return randuri;
}

// În locul personal, la prima sesiune a zilei (raportul 93, punctul 2 al probei 92): fără rândul acesta, asistentul
// întrebat „ce am de închis?” căuta și nu găsea nimic. Pornirea spune doar câte sunt și comanda; rândurile, cu
// alegerile, le arată asistentul la cerere. Organizațiile se aduc întâi, fără salvare (ca `consolidare.js dimineata`),
// doar la prima sesiune a zilei; ziua se ține local, în `.git/` al locului personal. → { n, organizatii } sau null
function laPornirePersonal(personal, om, { zi = ziLocala(), marcheaza = true, adu = null } = {}) {
  if (felulLocului(personal) !== 'personal' || !om || !fs.existsSync(path.join(personal, '.git'))) return null;
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SEMN_PORNIRE(personal), 'utf8')) || {}; } catch { s = {}; }
  if (s[om] === zi) return null;
  if (marcheaza) { s[om] = zi; incearca(() => fs.writeFileSync(SEMN_PORNIRE(personal), JSON.stringify(s)), null); }
  const { orgs } = locurile(personal, { om });
  if (adu) for (const o of orgs) incearca(() => adu(o.loc), null);
  const d = dimineata(personal, { om, zi });
  const n = { deInchis: d.n.deInchis, deAflat: d.n.deAflat, adunate: d.n.adunate, tinDe: d.n.tinDe };
  if (!n.deInchis && !n.deAflat && !n.adunate && !n.tinDe) return null;
  const cu = new Set([...d.deInchis.map((g) => g.numeOrganizatie), ...d.deAflat.map((r) => r.numeOrganizatie), ...d.adunate.map((a) => a.numeOrganizatie)]);
  return { n, organizatii: [...cu] };
}

function randPornirePersonal(r) {
  if (!r) return null;
  const { n } = r;
  const parti = [n.deInchis ? `${n.deInchis} de închis cu un cuvânt` : null, n.deAflat ? `${n.deAflat} de aflat` : null, n.adunate ? `${n.adunate} din zilele trecute` : null, n.tinDe ? `${n.tinDe} care țin de o organizație, nehotărâte` : null].filter(Boolean);
  return `founderOS: din memoria organizațiilor${r.organizatii.length ? ` (${r.organizatii.join(', ')})` : ''}, omul are ${parti.join(', ')}. Când le cere, i le arăți cu \`consolidare.js dimineata\`, cu alegerile, și închizi ce alege cu \`consolidare.js raspunde <cheia> "<alegerea>"\`.\n`;
}

// Rândul pentru „ale tale”: cel mult patru, apoi câte au rămas.
function randPornire(randuri) {
  if (!randuri.length) return null;
  const arata = randuri.slice(0, 4).map((r) => `${note.scurt(r.text, 110)} [${r.alegeri.join(' / ')}: \`${r.cheie}\`]`);
  return `din memoria organizației, de închis cu un cuvânt (${randuri.length}; \`consolidare.js raspunde <cheia> "<cuvântul>"\`): ${arata.join('; ')}${randuri.length > 4 ? `; și încă ${randuri.length - 4}: \`consolidare.js dimineata\`` : ''}`;
}

// ---------- Textul, pentru asistent ----------

function textRand(r) {
  const b = [`- ${r.text}${r.detaliu ? ` ${r.detaliu}` : ''}`];
  if (r.recomandare) b.push(`  Recomandarea: „${r.recomandare}”${r.motiv ? `, ${r.motiv}` : ''}.`);
  b.push(`  Alegi: ${r.alegeri.map((a, i) => (r.alegeri.length > 1 ? `${i + 1}. „${a}”` : `„${a}”`)).join(', ')} → \`consolidare.js raspunde ${r.cheie} "<alegerea>"\``);
  return b.join('\n');
}

// `inCloud`: organizațiile omului nu sunt în clona din cloud, deci rândul gol nu afirmă că n-au nimic (146c).
function text(d, { inCloud = false } = {}) {
  const b = [];
  if (inCloud) b.push('Organizațiile tale nu se văd din cloud: partea lor lipsește din pagina de azi și nu e o eroare.', '');
  for (const g of d.deInchis) b.push(`${g.titlu} (${g.numeOrganizatie}), de închis cu un cuvânt:`, ...g.randuri.map(textRand), '');
  if (d.deAflat.length) b.push('De aflat:', ...d.deAflat.map((r) => `- ${r.text} (\`${r.cheie}\`)`), `Le închizi pe toate cu „am văzut”: \`consolidare.js raspunde toate "am văzut"\`.`, '');
  for (const a of d.adunate) b.push(`- ${a.text}. Nu se mai arată rând cu rând: \`${a.chei.join('`, `')}\`.`);
  if (d.adunate.length) b.push('');
  if (d.tinDe && d.tinDe.organizatii.length) b.push(require('./tin-de').text(d.tinDe));
  return b.join('\n').trim() || (inCloud ? '' : 'Nimic de închis și nimic de aflat din organizațiile tale.');
}

module.exports = { AM_VAZUT, E_TOT_ASA, NU_MAI_E, dimineata, raspunde, laPornire, randPornire, laPornirePersonal, randPornirePersonal, randuriOrganizatie, citesteVazut, text, areDimineata };
