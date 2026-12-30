#!/usr/bin/env node
'use strict';
// Creează un loc nou (spațiul personal sau o organizație) din șabloane, cu repo Git propriu (§5, §6): structura
// metodologiei, cu Sistemul Operațional, Sistemul de Creștere, taskurile și Jurnalul Operațional, goale.
// Locul stă în `C:\founderos\organizatii\<id>` sau în `C:\founderos\personal`.
// Folosire: node loc-nou.js <cale> --nume "Yobi" --fel organizatie --om liviu --nume-om Liviu
// Locul personal (`--fel personal`) vine cu asistentul omului pornit, cu onboardingul de făcut, și cu formularele
// profilului (S37); `--asistent "Ada"` îi dă personajul (implicit „Asistentul”, schimbat de om la onboarding).
// O organizație (`--fel organizatie`) vine cu asistentul de sistem pornit, cu titularul `--om` (raportul 119);
// `--fara-asistentul-de-sistem` o face fără el (doar pentru probe și teste).

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { genereaza, refuzPersonal } = require('./adaptoare/claude/genereaza');
const { ID } = require('./nucleu/structura');

const SABLON = path.join(__dirname, 'sabloane', 'loc');
// Drepturile unui om nou, în locul lui personal (§7)
const DREPTURI = path.join(__dirname, 'sabloane', 'om', 'drepturi.yaml');
// Asistentul personal și profilul omului, în locul lui personal (S37)
const SABLON_OM = path.join(__dirname, 'sabloane', 'om', 'loc');
// șabloanele de Git n-au punct în nume, ca să nu lucreze ele însele în repo-ul programului
const REDENUMIRI = { gitignore: '.gitignore', gitattributes: '.gitattributes' };

function argumente(argv) {
  const a = { cale: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--fara-asistentul-de-sistem') a.faraAsistentulDeSistem = true;
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
    else a.cale = argv[i];
  }
  return a;
}

function copiaza(sursa, tinta, valori) {
  fs.mkdirSync(tinta, { recursive: true });
  for (const e of fs.readdirSync(sursa, { withFileTypes: true })) {
    const s = path.join(sursa, e.name);
    const t = path.join(tinta, REDENUMIRI[e.name] || e.name);
    if (e.isDirectory()) { copiaza(s, t, valori); continue; }
    const text = fs.readFileSync(s, 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m));
    fs.writeFileSync(t, text);
  }
}

// Pune șabloanele în loc (fără Git): la crearea unui loc și la refacerea unei repetiții.
// Numele folderului e id-ul locului, iar `om` e id-ul omului din membri.yaml: amândouă au forma id-urilor, altfel
// contractul și ceasul nu le recunosc (un folder „Cartobello Shăp” dădea `id: cartobello shăp`; citirea din 12 nov.).
// Numele ajunge între ghilimele în `loc.yaml` și în texte: rândurile noi și ghilimelele drepte l-ar strica; o pereche
// de ghilimele drepte devine „”, ca în textele pentru om.
function aplicaSablon(loc, { nume, fel, om, numeOm }) {
  if (!nume || !om) throw new Error('Lipsește --nume sau --om.');
  if (!ID.test(path.basename(loc))) throw new Error(`Numele folderului e id-ul locului: litere mici, cifre și cratimă (de exemplu cartobello), nu „${path.basename(loc)}”.`);
  if (!ID.test(String(om))) throw new Error(`--om e id-ul omului: litere mici, cifre și cratimă (de exemplu liviu), nu „${om}”.`);
  const curat = String(nume).replace(/"([^"]*)"/g, '„$1”').replace(/"/g, '”').replace(/\s+/g, ' ').trim();
  copiaza(SABLON, loc, { id: path.basename(loc), nume: curat, fel, om, nume_om: numeOm || om });
  return curat;
}

// Vocea cu care vine asistentul când omul n-a ales alta (la instalare, cu `--voce`, sau la onboarding). Îndrumarea de
// onboarding o recunoaște după acest text: cât e neschimbată, asistentul întreabă o dată cum să vorbească.
const VOCE_IMPLICITA = 'limpede, scurtă, caldă; spune ce a făcut și ce așteaptă de la om';

function locNou({ cale, nume, fel = 'organizatie', om, numeOm, asistent, voce, faraAsistentulDeSistem = false }) {
  if (!cale || !nume || !om) throw new Error('Lipsește calea, --nume sau --om.');
  if (!['personal', 'organizatie'].includes(fel)) throw new Error('--fel e „personal” sau „organizatie”.');
  const loc = path.resolve(cale);
  if (fs.existsSync(loc) && fs.readdirSync(loc).length) throw new Error(`Folderul există și nu e gol: ${loc}`);
  // Un loc are repo-ul lui: unul făcut în alt loc ar ajunge în repo-ul aceluia (în v1, `os-nou` refuza la fel).
  for (let d = path.dirname(loc); d !== path.dirname(d); d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'loc.yaml'))) throw new Error(`${loc} e în interiorul altui loc (${d}). Un loc nu se face în alt loc.`);
  }
  if (!ID.test(path.basename(loc))) throw new Error(`Numele folderului e id-ul locului: litere mici, cifre și cratimă (de exemplu cartobello), nu „${path.basename(loc)}”.`);
  nume = aplicaSablon(loc, { nume, fel, om, numeOm });
  if (fel === 'personal') {
    fs.copyFileSync(DREPTURI, path.join(loc, 'drepturi.yaml'));
    // destinatarii omului (§11): antetul explicat și lista goală; o schimbă omul, cu destinatari.js
    const D = require('./nucleu/destinatari');
    fs.writeFileSync(path.join(loc, D.FISIER), D.text([]));
    // personajul și numele ajung între ghilimele în fișă: ghilimelele drepte și rândurile noi l-ar strica
    const curat = (s) => String(s).replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
    // vocea e text liber scris de om: pe lângă ghilimele, scoatem și bara inversă, care în YAML între ghilimele e scăpare
    const voceCurata = curat(String(voce || '').replace(/\\/g, ' ')).slice(0, 300) || VOCE_IMPLICITA;
    // `AGENTS.md` al locului personal (24 nov.) îl înlocuiește pe cel al organizației: propunerile de schimbare,
    // problemele programului spre atelier
    copiaza(SABLON_OM, loc, { asistent: curat(asistent || 'Asistentul'), nume_om: curat(numeOm || om), voce: voceCurata, nume, fel });
  }
  // Somnul locului (procesul `consolidare`, docs/memoria-agentilor.md §6): de la început, în orice loc, fără rol.
  require('./nucleu/consolidare').punePeLoc(loc);
  // Asistentul de sistem (metodologia 1.4, §12; raportul 119): vine cu orice organizație,
  // cum asistentul vine cu omul. Pornit, cu titularul omul care face organizația și onboardingul de făcut, din pachetul
  // care vine cu programul (sau din locul pachetelor de pe calculator, cu o versiune publicată mai nouă).
  if (fel === 'organizatie' && !faraAsistentulDeSistem) {
    const sub = path.basename(path.dirname(loc)) === 'organizatii' ? path.dirname(path.dirname(loc)) : null;
    require('./nucleu/asistentul-de-sistem').pune(loc, { titular: om, radacinaFounderos: sub });
  }
  // starea locului o face programul (memoria organizației §10), de la început
  require('./nucleu/stare').refa(loc);
  genereaza(loc);
  const refuz = fel === 'personal' ? refuzPersonal(loc) : null;
  if (refuz) console.warn(refuz);

  const git = (...args) => execFileSync('git', args, { cwd: loc, stdio: 'pipe', windowsHide: true }).toString();
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  try {
    git('commit', '-q', '-m', `Locul „${nume}”, creat din șabloanele founderOS`);
  } catch (e) {
    console.warn('Locul e creat, dar commitul n-a mers (identitatea Git?):', e.stderr ? e.stderr.toString().trim() : e.message);
  }
  return loc;
}

if (require.main === module) {
  const a = argumente(process.argv.slice(2));
  try {
    const loc = locNou({ cale: a.cale, nume: a.nume, fel: a.fel, om: a.om, numeOm: a['nume-om'], asistent: a.asistent, voce: a.voce, faraAsistentulDeSistem: a.faraAsistentulDeSistem });
    console.log(`Locul e gata: ${loc}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

// Partea locului personal din șabloane (`sabloane/om/loc/`: asistentul, profilul, AGENTS.md al omului), peste un loc
// făcut cu `aplicaSablon`. Pentru proba unui pachet personal (`nucleu/pachete.js`), fără drepturi, Git sau agenți.
function aplicaSablonOm(loc, { asistent = 'Asistentul', numeOm, nume, voce = VOCE_IMPLICITA }) {
  copiaza(SABLON_OM, loc, { asistent, nume_om: numeOm || nume, voce, nume, fel: 'personal' });
}

module.exports = { locNou, aplicaSablon, aplicaSablonOm, VOCE_IMPLICITA };
