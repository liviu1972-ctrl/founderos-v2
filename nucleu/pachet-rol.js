'use strict';
// Rolul prefabricat (§7): un pachet ținut în afara programului, cu fișa, îndrumările, cunoașterea meseriei și
// procesele rolului, care se instalează într-un loc și se aduce la zi fără să atingă ce a scris locul.
//
// Pachetul:  pachet.yaml (id, versiune, nume) · rol/** → roluri/<id>/** · procese/<proces>/** → operational/procese/<proces>/**
//            Îndrumările de întreținere ale agentului (onboarding.md, biblioteca.md) stau în rol/indrumari/; muncile
//            rolului sunt procese, cu activitățile lor.
// În loc:    roluri/<id>/pachet.json ține minte ce a pus pachetul și cu ce conținut. Un fișier neschimbat de loc
//            se înlocuiește la aducerea la zi; unul schimbat de loc rămâne și se spune în raport.
//            Caietul și ce a aflat rolul în organizație nu sunt în pachet, deci nu se ating.
//            Un proces făcut de loc cu același id nu se acoperă: instalarea se oprește, cu mesaj.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parseaza, frontmatter } = require('./yaml');
const { ID, cale, membri, ziLocala } = require('./structura');

const amprenta = (continut) => crypto.createHash('sha256').update(continut).digest('hex').slice(0, 16);
// aceeași amprentă pe orice calculator, oricum ar scoate Git sfârșiturile de rând
const curat = (buf) => Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');

function fisiere(dir, baza = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? fisiere(p, baza) : [path.relative(baza, p).split(path.sep).join('/')];
  }).sort();
}

const ANTET = /^---\r?\n([\s\S]*?)\r?\n---/;
const cheie = (text, k) => { const m = ANTET.exec(text); const r = m && new RegExp(`^${k}:[ \\t]*(.*)$`, 'm').exec(m[1]); return r ? r[1].trim() : null; };

// Pune, schimbă sau scoate (valoare null) un rând din antet (fișă sau proces); un rând nou vine imediat după `id`.
function puneCheie(text, k, valoare) {
  const m = ANTET.exec(text);
  if (!m) return text;
  let antet = m[1].split(/\r?\n/).filter((r) => !new RegExp(`^${k}:`).test(r));
  if (valoare !== null) {
    const vechi = m[1].split(/\r?\n/).findIndex((r) => new RegExp(`^${k}:`).test(r));
    const unde = vechi >= 0 ? vechi : antet.findIndex((r) => /^id:/.test(r)) + 1;
    antet = [...antet.slice(0, unde), `${k}: ${valoare}`, ...antet.slice(unde)];
  }
  return text.replace(ANTET, () => `---\n${antet.join('\n')}\n---`);
}

// Alegerile locului din fișă: rămân ale lui la orice aducere la zi.
// `memorie`: treapta de memorie a agentului (docs/memoria-agentilor.md §8), aleasă de loc.
// `model` (1 dec., Liviu: „la fiecare agent modelul”): modelul rulărilor lui fără om; un pachet îl poate propune,
// dar ce a ales locul rămâne la aducerea la zi.
// `raspunde_la` (30 dec.): celelalte nume la care vine asistentul.
const ALE_LOCULUI = ['titular', 'personaj', 'raspunde_la', 'gen', 'voce', 'stare', 'onboarding', 'schimbari', 'memorie', 'model'];
// Fișa fără alegerile locului și fără rândul versiunii: partea care e a pachetului.
const miez = (text) => [...ALE_LOCULUI, 'pachet'].reduce((t, k) => puneCheie(t, k, null), text);

// Alegerile locului din `proces.md` adus de pachet, ca cele din fișă: dacă procesul rulează, pe contul cui și unde
// stă în harta organizației hotărăște locul, iar aducerea la zi nu le atinge.
// `creat_la` (ceasul în cloud, §8a punctul 12): data apariției procesului în loc, pusă de program la primul commit.
const ALE_LOCULUI_PROCES = ['stare', 'gazda', 'macroproces', 'divizie', 'creat_la'];
// Frecvența procesului periodic e a organizației, nu a pachetului (rețeta 3; hotărârea lui Liviu, 1 dec.): pachetul
// vine cu o frecvență obișnuită, iar agentul o potrivește la onboarding („semestrial”, „niciodata” pentru ce nu se
// aplică), cu motivul într-un rând. Rândurile acestea, de sub `declansator:`, rămân cum le-a pus locul și nu fac
// procesul „schimbat de loc”.
const ALE_LOCULUI_DECLANSATOR = ['cadenta', 'ziua', 'ore', 'fereastra', 'motiv'];
const CHEIE_DECL = /^[ \t]+([a-z_]+):/;

// Blocul `declansator:` din rândurile antetului: { i, j } (rândurile lui sunt i+1 … j-1) sau null, când lipsește ori e
// scris pe un singur rând.
function blocDeclansator(randuri) {
  const i = randuri.findIndex((r) => /^declansator:[ \t]*$/.test(r));
  if (i < 0) return null;
  let j = i + 1;
  while (j < randuri.length && /^[ \t]+\S/.test(randuri[j])) j++;
  return { i, j };
}
const randuriAntet = (text) => { const m = ANTET.exec(text); return m ? m[1].split(/\r?\n/) : null; };

// Alegerile locului din declanșator, rândurile cum sunt scrise: { cadenta: '  cadenta: semestrial', … }; null când
// declanșatorul nu e un bloc.
function aleseDeclansator(text) {
  const r = randuriAntet(text);
  const b = r && blocDeclansator(r);
  if (!b) return null;
  const out = {};
  for (const x of r.slice(b.i + 1, b.j)) { const k = CHEIE_DECL.exec(x); if (k && ALE_LOCULUI_DECLANSATOR.includes(k[1])) out[k[1]] = x; }
  return out;
}

// Pune în declanșatorul lui `text` alegerile `alese` (din `aleseDeclansator`): în locul rândurilor lui, în ordinea
// lui; ce are doar locul vine la sfârșitul blocului, iar ce are doar pachetul pleacă. `{}`: fără niciunul.
function puneDeclansator(text, alese) {
  const r = randuriAntet(text);
  const b = r && blocDeclansator(r);
  if (!b || !alese) return text;
  const puse = new Set();
  const bloc = [];
  for (const x of r.slice(b.i + 1, b.j)) {
    const k = CHEIE_DECL.exec(x);
    if (!k || !ALE_LOCULUI_DECLANSATOR.includes(k[1])) { bloc.push(x); continue; }
    if (alese[k[1]]) { bloc.push(alese[k[1]]); puse.add(k[1]); }
  }
  for (const k of ALE_LOCULUI_DECLANSATOR) if (alese[k] && !puse.has(k)) bloc.push(alese[k]);
  const antet = [...r.slice(0, b.i + 1), ...bloc, ...r.slice(b.j)];
  return text.replace(ANTET, () => `---\n${antet.join('\n')}\n---`);
}

const miezProcesVechi = (text) => ALE_LOCULUI_PROCES.reduce((t, k) => puneCheie(t, k, null), text);
const miezProces = (text) => puneDeclansator(miezProcesVechi(text), {});
// Amprentele părții pachetului dintr-un `proces.md` al locului: cea de acum și cea de dinainte de rețeta 3 (fără
// frecvența locului), ca un manifest vechi să nu vadă fiecare proces drept „schimbat de loc”.
const semneProces = (text) => [amprenta(miezProces(text)), amprenta(miezProcesVechi(text))];
const PROCES_MD = /^operational\/procese\/[^/]+\/proces\.md$/;
const AUTOMATE = ['timp', 'email'];

// Sursa pachetului se ține față de loc (`../pachete/pachete/<id>`), ca rădăcina programului (§5): manifestul intră
// în Git, iar pe calculatorul unui coleg aceeași cale duce la clona lui a locului pachetelor, nu la o cale a
// calculatorului care a instalat (proba 11). O sursă de pe alt disc rămâne absolută; una veche, absolută, se citește la fel.
function sursaRelativa(loc, sursa) {
  const abs = path.resolve(sursa);
  const rel = path.relative(path.resolve(loc), abs);
  return (rel && !path.isAbsolute(rel) ? rel : abs).split(path.sep).join('/');
}
const sursaPachetului = (loc, m) => (m.sursa ? path.resolve(loc, m.sursa) : null);

// `aducereLaZi`: pachetul cu aducere la zi își primește singur versiunile noi (`aduceLaZiRolurile`); cel fără rămâne
// cum a fost instalat. Nespus, rămâne alegerea de la instalare; la prima instalare, cu aducere la zi.
// `sursa`: folderul pachetului la sursa lui, ținut minte pentru aducerea la zi, când `pachet` e versiunea publicată
// scoasă într-un folder temporar (`nucleu/pachete.js`).
function instaleazaRol({ pachet, loc, titular = null, personaj = null, raspundeLa = null, voce = null, pornit = false, aducereLaZi = null, sursa = null }) {
  if (!fs.existsSync(path.join(pachet, 'pachet.yaml'))) throw new Error(`${pachet} nu e un pachet de rol (lipsește pachet.yaml).`);
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(`${loc} nu e un loc founderOS (lipsește loc.yaml).`);
  const date = parseaza(fs.readFileSync(path.join(pachet, 'pachet.yaml'), 'utf8'));
  const id = String(date.id || '');
  const versiune = String(date.versiune || '');
  if (!/^[a-z][a-z0-9-]*$/.test(id) || !versiune) throw new Error('pachet.yaml are nevoie de `id` (litere mici, cifre, liniuțe) și de `versiune`.');
  if (!fs.existsSync(path.join(pachet, 'rol', 'fisa.md'))) throw new Error('Pachetul nu are rol/fisa.md.');
  // Un rol prefabricat nu știe nimic despre loc: îl învață la onboarding, care face parte din pachet (§7).
  if (!fs.existsSync(path.join(pachet, 'rol', 'indrumari', 'onboarding.md'))) throw new Error('Pachetul nu are rol/indrumari/onboarding.md: un rol prefabricat vine cu onboardingul lui.');
  // §7, pachetul 22: un rol fără agent e al omului, fără personaj și voce
  if ((personaj || raspundeLa || voce) && /^agent:\s*false\s*$/m.test(fs.readFileSync(path.join(pachet, 'rol', 'fisa.md'), 'utf8').split(/^---\s*$/m)[1] || '')) throw new Error('Rolul din pachet e fără asistent (agent: false): n-are personaj și voce. Instalează-l fără --personaj, --raspunde-la și --voce.');

  const admin = String(parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')).admin_agenti || '');
  const dirRol = cale.dirRol(id);
  const caleManifest = path.join(loc, dirRol, 'pachet.json');
  const nou = !fs.existsSync(caleManifest);
  if (nou && fs.existsSync(path.join(loc, dirRol, 'fisa.md'))) throw new Error(`Locul are deja un rol „${id}” făcut aici, nu din pachet. Pachetul nu se pune peste el.`);
  const vechi = nou ? { fisiere: {} } : JSON.parse(fs.readFileSync(caleManifest, 'utf8'));

  // ce aduce pachetul, cu calea din loc
  const aduse = new Map();
  for (const rel of fisiere(path.join(pachet, 'rol'))) aduse.set(`${dirRol}/${rel}`, path.join(pachet, 'rol', rel));
  for (const rel of fisiere(path.join(pachet, 'procese'))) aduse.set(`${cale.procese()}/${rel}`, path.join(pachet, 'procese', rel));
  // Un proces al locului cu același id (făcut aici sau venit cu alt pachet) nu se acoperă și nu se amestecă cu al
  // pachetului: totul se oprește înainte de orice scriere, ca la rolul făcut în loc.
  const dirProcese = path.join(pachet, 'procese');
  for (const p of fs.existsSync(dirProcese) ? fs.readdirSync(dirProcese, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []) {
    if (!ID.test(p)) throw new Error(`Pachetul are un proces cu id nepermis: „${p}” (litere mici, cifre, liniuțe).`);
    if (!fs.existsSync(path.join(dirProcese, p, 'proces.md'))) throw new Error(`Procesul „${p}” din pachet nu are proces.md.`);
    const alPachetului = Object.keys(vechi.fisiere).some((rel) => rel.startsWith(`${cale.dirProces(p)}/`));
    if (!alPachetului && fs.existsSync(path.join(loc, cale.dirProces(p)))) throw new Error(`Locul are deja un proces „${p}” făcut aici, nu din acest pachet. Pachetul nu se pune peste el.`);
  }

  // Formularele (`formulare:` din pachet.yaml): fișierele pe care le completează organizația. Vin o dată, la instalare sau
  // când o versiune aduce un formular nou, și nu se mai înlocuiesc și nu se scot: o schimbare a formei lor ajunge la
  // organizație prin lista schimbărilor, ca rolul să-și mute singur ce a scris (hotărârea lui Liviu, 12 nov.).
  const formulare = new Set((Array.isArray(date.formulare) ? date.formulare : []).map((f) => `${dirRol}/${f}`));
  const raport = { id, versiune, dinVersiunea: vechi.versiune || null, noi: [], aduseLaZi: [], pastrate: [], scoase: [] };
  const manifest = { pachet: id, versiune, instalat: ziLocala(),
    sursa: sursaRelativa(loc, sursa || pachet), aducere_la_zi: aducereLaZi === null ? vechi.aducere_la_zi !== false : !!aducereLaZi,
    formulare: [...formulare].map((r) => r.slice(dirRol.length + 1)), formulare_puse: {}, fisiere: {} };
  // Amprenta fiecărui formular așa cum l-a pus pachetul: unul care nu mai arată așa a fost scris de organizație.
  // La un manifest de dinainte de formulare, fișierul stătea printre ale pachetului, cu amprenta lui acolo.
  const pusa = (rel) => (vechi.formulare_puse || {})[rel] || vechi.fisiere[rel] || null;
  // Onboardingul e început când organizația a scris deja într-un formular (hotărârea arhitectului, 12 nov., 04c).
  const inceput = [...formulare].some((rel) => fs.existsSync(path.join(loc, rel)) && pusa(rel) && amprenta(curat(fs.readFileSync(path.join(loc, rel)))) !== pusa(rel));
  // Lista schimbărilor (ce privește organizația) s-a schimbat de la ultima aducere: rolul are de citit ce e nou (§7).
  const relSchimbari = cale.schimbariRol(id);
  // Și când o versiune nouă aduce lista pentru prima dată (rolul era instalat, fără ea).
  const schimbariNoi = !!vechi.versiune && aduse.has(relSchimbari) && amprenta(curat(fs.readFileSync(aduse.get(relSchimbari)))) !== vechi.fisiere[relSchimbari];
  // la `proces.md` se compară partea pachetului, fără alegerile locului
  const semnLocal = (rel, tinta) => { const c = curat(fs.readFileSync(tinta)); return PROCES_MD.test(rel) ? semneProces(c.toString('utf8')) : [amprenta(c)]; };
  const neschimbat = (rel, tinta) => vechi.fisiere[rel] && semnLocal(rel, tinta).includes(vechi.fisiere[rel]);
  // Cărțile rolului înlocuite sau scoase acum: semnele și notele de pe părțile lor primesc „de reverificat” (D §7).
  const B = require('./biblioteca');
  const eCarte = (rel) => rel.startsWith(`${cale.biblioteca(id)}/`) && /^[^/]+\.md$/.test(rel.slice(cale.biblioteca(id).length + 1)) && !B.NU_SUNT_CARTI.includes(path.basename(rel));
  const cartiSchimbate = [];

  for (const [rel, deUnde] of aduse) {
    const tinta = path.join(loc, rel);
    let continut = curat(fs.readFileSync(deUnde));
    if (formulare.has(rel)) {
      if (!fs.existsSync(tinta)) { fs.mkdirSync(path.dirname(tinta), { recursive: true }); fs.writeFileSync(tinta, continut); raport.noi.push(rel); manifest.formulare_puse[rel] = amprenta(continut); } else if (pusa(rel)) manifest.formulare_puse[rel] = pusa(rel);
      continue;
    }
    if (rel === `${dirRol}/fisa.md`) {
      // Fișa: partea pachetului se compară fără alegerile locului, ca un personaj schimbat să nu oprească aducerea la zi.
      const local = fs.existsSync(tinta) ? curat(fs.readFileSync(tinta)).toString('utf8') : null;
      // Personajul „Yobi” al asistentului de sistem venea din pachet, nu-l alesese locul: pleacă la aducerea la zi (§19, 167).
      const D = require('./asistentul-de-sistem');
      const alLocului = (k) => (k === 'personaj' && !D.personajul(id, frontmatter(local).date) ? null : cheie(local, k));
      // Rolul vine pregătit, cu onboardingul de făcut: omul îl pornește, iar prima lui treabă e să afle locul.
      // La aducerea la zi, starea și onboardingul sunt cele din fișa locului.
      const alese = { titular, personaj: personaj && JSON.stringify(personaj), raspunde_la: raspundeLa && raspundeLa.length ? `[${raspundeLa.map((x) => JSON.stringify(x)).join(', ')}]` : null, voce: voce && JSON.stringify(voce),
        stare: local === null && !pornit ? 'pregatit' : null, onboarding: local === null ? 'de-facut' : null,
        // Un rol care n-a început onboardingul citește totul de la început; unul care l-a început (a scris deja într-un
        // formular) are de citit ce e nou, ca să nu-i scape o schimbare de formă (§7; găsit la proba 04b).
        schimbari: schimbariNoi && local && (cheie(local, 'onboarding') !== 'de-facut' || inceput) ? 'de-citit' : null };
      let text = puneCheie(continut.toString('utf8'), 'pachet', JSON.stringify(`${id}@${versiune}`));
      for (const k of ALE_LOCULUI) {
        const v = alese[k] || (local ? alLocului(k) : null);
        if (v) text = puneCheie(text, k, v);
      }
      // fără titular spus, rolul e al administratorului agenților
      if (!cheie(text, 'titular') && admin) text = puneCheie(text, 'titular', admin);
      if (!cheie(text, 'titular')) throw new Error('Fișa are nevoie de un titular: dă --titular <id din membri.yaml>.');
      // §7: titularul e un id din membri.yaml; la un rol cu mai mulți titulari (17 nov.), fiecare din listă
      const titularii = require('./model').titulariDin(parseaza(`t: ${cheie(text, 'titular')}`).t);
      const strain = titularii.find((x) => !membri(loc).includes(x)) || (titularii.length ? null : cheie(text, 'titular'));
      if (fs.existsSync(path.join(loc, 'membri.yaml')) && strain) throw new Error(`Titularul „${strain}” nu e în membri.yaml al locului.`);
      const semn = amprenta(miez(text));
      manifest.fisiere[rel] = semn;
      if (local === null) raport.noi.push(rel);
      else if (local === text) continue;
      else if ([semn, vechi.fisiere[rel]].includes(amprenta(miez(local)))) { if (amprenta(miez(local)) !== semn) raport.aduseLaZi.push(rel); } else {
        // corpul fișei a fost schimbat de loc: rămâne al lui, doar rândul `pachet` arată versiunea adusă
        raport.pastrate.push(rel);
        manifest.fisiere[rel] = vechi.fisiere[rel] || semn;
        // dar marcajul cărților schimbate și un titular nou, dat acum, ajung și aici (§7)
        let pastrat = puneCheie(local, 'pachet', JSON.stringify(`${id}@${versiune}`));
        if (alese.schimbari) pastrat = puneCheie(pastrat, 'schimbari', alese.schimbari);
        if (titular) pastrat = puneCheie(pastrat, 'titular', titular);
        // la fel personajul și vocea alese acum de loc (`--personaj`, `--voce`), fără editare de mână a fișei (09)
        if (alese.personaj || !alLocului('personaj')) pastrat = puneCheie(pastrat, 'personaj', alese.personaj || null);
        if (alese.raspunde_la) pastrat = puneCheie(pastrat, 'raspunde_la', alese.raspunde_la);
        if (alese.voce) pastrat = puneCheie(pastrat, 'voce', alese.voce);
        fs.writeFileSync(tinta, pastrat);
        continue;
      }
      fs.mkdirSync(path.dirname(tinta), { recursive: true });
      fs.writeFileSync(tinta, text);
      continue;
    }
    if (PROCES_MD.test(rel)) {
      // Procesul: ca la fișă, partea pachetului se compară fără alegerile locului (stare, gazdă, macroproces, divizie).
      const local = fs.existsSync(tinta) ? curat(fs.readFileSync(tinta)).toString('utf8') : null;
      let text = continut.toString('utf8');
      if (local === null) {
        // Un proces cu declanșator automat vine în probă: ceasul îl vede, dar nu-l pornește până nu hotărăște omul.
        // Gazda nespusă e organizația (administratorul agenților).
        const dec = frontmatter(text).date.declansator;
        if (AUTOMATE.includes(dec && typeof dec === 'object' ? dec.fel : dec)) {
          text = puneCheie(text, 'stare', 'proba');
          if (!cheie(text, 'gazda')) text = puneCheie(text, 'gazda', 'organizatie');
        }
      } else {
        for (const k of ALE_LOCULUI_PROCES) { const v = cheie(local, k); if (v) text = puneCheie(text, k, v); }
        // frecvența locului (rețeta 3), doar când și pachetul are un declanșator pe timp
        const dec = frontmatter(text).date.declansator;
        if (dec && typeof dec === 'object' && dec.fel === 'timp') text = puneDeclansator(text, aleseDeclansator(local));
      }
      const semn = amprenta(miezProces(text));
      manifest.fisiere[rel] = semn;
      if (local === null) raport.noi.push(rel);
      else if (local === text) continue;
      else if ([semn, vechi.fisiere[rel]].includes(amprenta(miezProces(local))) || amprenta(miezProcesVechi(local)) === vechi.fisiere[rel]) { if (amprenta(miezProces(local)) !== semn) raport.aduseLaZi.push(rel); } else {
        // procesul a fost rescris de loc: rămâne al lui
        raport.pastrate.push(rel);
        manifest.fisiere[rel] = vechi.fisiere[rel] || semn;
        continue;
      }
      fs.mkdirSync(path.dirname(tinta), { recursive: true });
      fs.writeFileSync(tinta, text);
      continue;
    }
    const semn = amprenta(continut);
    manifest.fisiere[rel] = semn;
    if (!fs.existsSync(tinta)) { raport.noi.push(rel); } else if (amprenta(curat(fs.readFileSync(tinta))) === semn) { continue; } else if (neschimbat(rel, tinta)) {
      raport.aduseLaZi.push(rel);
      if (eCarte(rel)) cartiSchimbate.push({ fisier: path.basename(rel), vechi: fs.readFileSync(tinta, 'utf8'), nou: continut.toString('utf8') });
    } else {
      // schimbat de loc: rămâne al lui
      raport.pastrate.push(rel);
      manifest.fisiere[rel] = vechi.fisiere[rel] || semn;
      continue;
    }
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, continut);
  }

  // ce a scos pachetul între timp pleacă din loc, dacă locul nu l-a schimbat
  for (const rel of Object.keys(vechi.fisiere)) {
    if (aduse.has(rel)) continue;
    const tinta = path.join(loc, rel);
    if (!fs.existsSync(tinta)) continue;
    if (!neschimbat(rel, tinta)) { raport.pastrate.push(rel); continue; }
    fs.rmSync(tinta);
    raport.scoase.push(rel);
    if (eCarte(rel)) cartiSchimbate.push({ fisier: path.basename(rel), vechi: null });
    // folderele rămase goale pleacă și ele: un proces scos din pachet nu lasă un folder fără proces.md
    for (let d = path.dirname(tinta); d.startsWith(path.resolve(loc) + path.sep); d = path.dirname(d)) {
      try { fs.rmdirSync(d); } catch { break; }
    }
  }

  // o carte scoasă din pachet atinge toate semnele și notele de pe ea
  raport.deReverificat = cartiSchimbate.map((c) => {
    const titluri = c.vechi == null ? null : B.titluriAtinse(B.corpCarte(c.vechi), B.corpCarte(c.nou));
    return B.marcheazaCarteaSchimbata(loc, id, c.fisier, titluri);
  });

  fs.writeFileSync(caleManifest, `${JSON.stringify(manifest, null, 1)}\n`);
  return raport;
}

// Aducerea la zi a rolurilor unui loc (§7), separată de a programului: fiecare rol venit dintr-un pachet cu
// aducere la zi primește ultima versiune publicată a pachetului (tagul `<id>-<versiune>` din depozitul sursei),
// dacă sursa e pe acest calculator; ce e în lucru în folderul pachetului nu ajunge în organizații. Tagurile unei
// surse cu depozit la distanță se aduc întâi de acolo, cel mult o dată pe zi. Nimic din ce e al locului nu se atinge.
function aduceLaZiRolurile(loc, { retea = true, zi = ziLocala() } = {}) {
  const { execFileSync } = require('child_process');
  const P = require('./pachete');
  const dirRoluri = path.join(loc, cale.roluri());
  if (!fs.existsSync(dirRoluri)) return [];
  const rapoarte = [];
  for (const d of fs.readdirSync(dirRoluri, { withFileTypes: true })) {
    const caleManifest = path.join(dirRoluri, d.name, 'pachet.json');
    if (!d.isDirectory() || !fs.existsSync(caleManifest)) continue;
    const m = JSON.parse(fs.readFileSync(caleManifest, 'utf8'));
    const id = m.pachet || d.name;
    // pachetul care vine și cu programul (`sabloane/pachete/<id>`, raportul 119: asistentul de sistem) e a doua sursă, pe
    // orice calculator: versiunea lui vine cu programul adus la zi
    const inclus = P.inclus(id);
    const sursa0 = sursaPachetului(loc, m);
    const sursa = sursa0 && fs.existsSync(sursa0) && !P.eInclus(sursa0) ? sursa0 : null;
    if (m.aducere_la_zi === false || (!sursa && !inclus)) continue;
    if (retea && sursa) {
      try {
        const git = (...a) => execFileSync('git', ['-C', sursa, ...a], { stdio: 'pipe', timeout: 20000, windowsHide: true }).toString().trim();
        const semn = path.join(git('rev-parse', '--absolute-git-dir'), 'founderos-ultima-aducere');
        if (git('remote') && !(fs.existsSync(semn) && fs.readFileSync(semn, 'utf8').trim() === zi)) {
          fs.writeFileSync(semn, zi);
          git('fetch', '-q', '--tags', 'origin');
        }
      } catch { /* sursa nu e în Git sau rețeaua nu răspunde: rămân versiunile de pe calculator */ }
    }
    const publicate = sursa ? P.versiuni(sursa, id) : [];
    let ultima = publicate[publicate.length - 1];
    // copia programului bate sursa doar când e mai nouă (la egalitate, sursa: ca la conectori)
    let dinProgram = false;
    if (inclus) {
      let v = '';
      try { v = String(parseaza(fs.readFileSync(path.join(inclus, 'pachet.yaml'), 'utf8')).versiune || ''); } catch { v = ''; }
      if (/^\d+\.\d+\.\d+$/.test(v) && (!ultima || P.comparaVersiuni(v, ultima) > 0)) { ultima = v; dinProgram = true; }
    }
    if (!ultima || ultima === m.versiune || (m.versiune && /^\d+\.\d+\.\d+$/.test(m.versiune) && P.comparaVersiuni(ultima, m.versiune) < 0)) continue;
    let dir = null;
    try {
      if (!dinProgram) dir = P.scoateVersiunea(sursa, id, ultima);
      // commitul ei, nu în „Salvare la pornirea sesiunii” (raportul 20): doar fișierele scrise de aducerea la zi
      const S = fs.existsSync(path.join(loc, '.git')) ? require('./sincronizare') : null;
      const inainte = S ? S.nesalvate(loc) : null;
      const r = instaleazaRol({ pachet: dinProgram ? inclus : dir, loc, sursa: dinProgram ? inclus : sursa });
      if (S) { try { S.salveazaCai(loc, `Rolul ${d.name} adus la zi din pachet: ${m.versiune || '?'} → ${ultima}`, S.scrisDe(inainte, S.nesalvate(loc))); } catch { /* rămâne pentru salvarea următoare */ } }
      rapoarte.push(r);
    } catch (e) { rapoarte.push({ id: d.name, eroare: e.message }); } finally { if (dir) fs.rmSync(dir, { recursive: true, force: true }); }
  }
  return rapoarte;
}

module.exports = { instaleazaRol, aduceLaZiRolurile, puneCheie };
