#!/usr/bin/env node
'use strict';
// Hook-urile Claude ale unui loc (§18: puține, fiecare cu rostul lui; aici pornirea și sfârșitul; frâna ceasului e
// `frana.js`, paza pe destinatar a emailului e `paza-email.js`). Folosire, din `.claude/settings.json`:
//   node hook.js start   SessionStart: hărțile, metodologia și agenții la zi, conversațiile rămase (și ale sesiunilor închise forțat), aducerea modificărilor;
//                        în locul personal, propunerea zilnică a onboardingului cât minimul nu e gata; aplicația
//                        founderOS a locului, pornită dacă nu merge (doar cu om de față), cu adresa ei în context
//   node hook.js end     SessionEnd: copia brută în arhivă, apoi conversia și trimiterea, în fundal
// SessionEnd are un buget scurt, deci acolo doar se copiază fișierul; restul rulează detașat.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { genereaza, refuzPersonal } = require('./genereaza');
const { aduceLaZiRolurile } = require('../../nucleu/pachet-rol');
const { capteaza } = require('../../nucleu/conversatii');
const { sincronizeaza } = require('../../nucleu/sincronizare');
const { taskImpacare } = require('../../nucleu/taskuri');
const { omulDeAici } = require('../../nucleu/om');
const { radacina, locPersonal, felulLocului, ziLocala } = require('../../nucleu/structura');
const { preferinte } = require('../../nucleu/memorie');
const { scrieHartaOrganizatiei, aduceMetodologia, citesteRoluri } = require('../../nucleu/harta');
const conectori = require('../../nucleu/conectori');
const { parseaza } = require('../../nucleu/yaml');

const PROGRAM = path.resolve(__dirname, '..', '..').replace(/\\/g, '/');
// Ce ține de conversația unei sesiuni, nu de muncă: transcrierea, nota sesiunii și starea (AGENTS.md). La o discuție de
// la distanță le salvează apelantul, o dată pe fir.
const { CAI_CONVERSATIE } = require('../../nucleu/sesiune-interfata');

// Sincronizează și, dacă au rămas variante, lasă taskul de împăcare (salvat la sincronizarea următoare).
function sincronizeazaSiImpaca(loc, cine, mesaj, timeoutRetea, fara = []) {
  const r = sincronizeaza(loc, { om: cine.om, mesaj, timeoutRetea, fara });
  const T = taskImpacare(loc, r.variante || [], cine.om);
  if (T) sincronizeaza(loc, { om: cine.om, mesaj: `Taskul de împăcare: ${T.titlu}`, timeoutRetea, fara });
  return { ...r, impacare: T };
}

const dirArhiva = (loc) => path.join(radacina(loc), 'arhiva', path.basename(loc), 'conversatii');
const sursaRel = (loc, f) => path.relative(radacina(loc), f).split(path.sep).join('/');
const evidenta = (loc) => path.join(loc, '.git', 'founderos-captate.json');

// Copia brută a transcrierilor locului, din folderul platformei. La pornire le prinde și pe cele
// ale sesiunilor care nu s-au închis curat (aplicație închisă forțat, calculator oprit).
function copiazaTranscrieri(loc, dirPlatforma) {
  if (!dirPlatforma || !fs.existsSync(dirPlatforma)) return;
  for (const e of fs.readdirSync(dirPlatforma, { withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith('.jsonl')) copiazaSesiunea(loc, path.join(dirPlatforma, e.name));
    else if (e.isDirectory()) copiazaSubagentii(loc, dirPlatforma, e.name); // și ai unei sesiuni al cărei fișier a dispărut
  }
}

const maiNoua = (sursa, tinta) => !fs.existsSync(tinta) || fs.statSync(tinta).mtimeMs < fs.statSync(sursa).mtimeMs;

// Transcrierea unei sesiuni și ale subagenților ei. Platforma le ține pe ale subagenților (colegii aduși separat, §7)
// în `<sesiune>/subagents/agent-<id>.jsonl`, cu tipul și descrierea în `agent-<id>.meta.json`; în arhivă stau lângă
// a sesiunii, ca `<sesiune>_agent-<id>.jsonl` (ca în v1, `tools/lib/arhiva.js`).
function copiazaSesiunea(loc, caleJsonl) {
  const dir = dirArhiva(loc);
  fs.mkdirSync(dir, { recursive: true });
  const tinta = path.join(dir, path.basename(caleJsonl));
  if (maiNoua(caleJsonl, tinta)) fs.copyFileSync(caleJsonl, tinta);
  copiazaSubagentii(loc, path.dirname(caleJsonl), path.basename(caleJsonl, '.jsonl'));
}

function copiazaSubagentii(loc, dirPlatforma, sesiune) {
  const sub = path.join(dirPlatforma, sesiune, 'subagents');
  if (!fs.existsSync(sub)) return;
  const dir = dirArhiva(loc);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(sub)) {
    if (!/^agent-[\w-]{1,80}\.(jsonl|meta\.json)$/.test(f)) continue;
    const tinta = path.join(dir, `${sesiune}_${f}`);
    if (maiNoua(path.join(sub, f), tinta)) fs.copyFileSync(path.join(sub, f), tinta);
  }
}

// Subagentul unei copii brute `<sesiune>_agent-<id>.jsonl`: { id, tip, descriere }, din fișierul meta de lângă ea.
function agentul(abs) {
  const m = /_agent-([\w-]{1,80})\.jsonl$/.exec(abs);
  if (!m) return null;
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(abs.replace(/\.jsonl$/, '.meta.json'), 'utf8')) || {}; } catch { /* fără meta */ }
  return { id: m[1], tip: typeof meta.agentType === 'string' ? meta.agentType : null, descriere: typeof meta.description === 'string' ? meta.description : null };
}

// Convertește copiile brute schimbate de la ultima captare.
function captureazaRamase(loc, cine) {
  const dir = dirArhiva(loc);
  if (!fs.existsSync(dir)) return [];
  let vazute = {};
  try { vazute = JSON.parse(fs.readFileSync(evidenta(loc), 'utf8')); } catch { /* prima dată */ }
  const scrise = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl'))) {
    const abs = path.join(dir, f);
    const mtime = fs.statSync(abs).mtimeMs;
    if (vazute[f] === mtime) continue;
    try {
      const rel = capteaza(abs, { loc, ...cine, sursa: sursaRel(loc, abs), agent: agentul(abs) });
      if (rel) scrise.push(rel);
      vazute[f] = mtime;
    } catch (e) {
      process.stderr.write(`founderOS: n-am putut capta ${f}: ${e.message}\n`);
    }
  }
  fs.writeFileSync(evidenta(loc), JSON.stringify(vazute));
  return scrise;
}

function raportVariante(variante, impacare) {
  if (!variante.length) return '';
  const lista = variante.map((v) => `- \`${v.cale}\`: varianta de aici e în \`${v.varianta}\``).join('\n');
  const task = impacare ? ` Taskul de împăcare: \`${impacare.cale}\`.` : '';
  return `founderOS: la sincronizare, aceleași fișiere s-au schimbat și aici, și pe GitHub. Ambele variante sunt păstrate, una lângă alta; spune-i omului.${task}\n${lista}\n`;
}

// Taskurile unite singure la sincronizare se spun doar când același câmp s-a schimbat în ambele părți:
// atunci a rămas varianta mai nouă, iar cealaltă e în istoricul taskului.
function raportUnite(unite) {
  const cu = (unite || []).filter((u) => u.suprapuneri.length);
  if (!cu.length) return '';
  const lista = cu.map((u) => `- „${u.titlu}” (\`${u.cale}\`): ${[...new Set(u.suprapuneri.map((s) => s.unde))].join(', ')}`).join('\n');
  return `founderOS: la sincronizare, acestea au fost schimbate și aici, și de un coleg, în același câmp. A rămas varianta mai nouă; cealaltă e scrisă în element, pentru cel înlocuit, care o vede la „Te așteaptă” și la pornirea sesiunii lui. Spune-i omului într-un rând.\n${lista}\n`;
}

// Pachetul 22: schimbările omului de aici înlocuite la unirea a două calculatoare (același câmp, schimbat și de un
// coleg). Se spun o dată, la pornirea sesiunii lui, și se marchează văzute; în pagină apar la „Te așteaptă” până atunci.
function raportInlocuiri(loc, cine) {
  let lista = [];
  try { lista = require('../../nucleu/inlocuiri').aleOmului(loc, cine.om); } catch { return ''; }
  if (!lista.length) return '';
  const { text, marcheaza } = require('../../nucleu/inlocuiri');
  const nume = (r) => { const m = /^om:(.+)$/.exec(String(r)); const x = m ? require('../../nucleu/om').membrul(loc, m[1]) : null; return x && x.nume ? String(x.nume) : String(r).replace(/^[a-z]+:/, ''); };
  const randuri = lista.map((x) => `- „${x.titlu}” (\`${x.cheie}\`): ${text(x.inlocuire, nume)}`);
  for (const x of lista) { try { marcheaza(loc, x.cheie, x.inlocuire.id, { de: `om:${cine.om}` }); } catch { /* rămâne pentru data viitoare */ } }
  return `founderOS: unele schimbări ale omului de aici au fost înlocuite la sincronizare de schimbarea unui coleg, mai nouă, în același câmp. Spune-i omului, pe scurt, și întreabă-l dacă vrea să pună valoarea lui înapoi.\n${randuri.join('\n')}\n`;
}

// Ce află sesiunea la pornire, pe scurt: unde e programul, cu ce comenzi se scrie execuția, cum se citește modelul,
// cum se caută în memorie și cum se deschid sertarele responsabilului.
const CONTEXT = `founderOS: programul e în ${PROGRAM}; comenzile lui se cheamă cu \`node "${PROGRAM}/<comanda>"\`. Execuția se scrie doar cu ele, nu cu editarea fișierelor, ca să rămână versiunea și istoricul: taskurile cu \`task.js\`, cazurile proceselor cu \`caz.js\` (ce produci pentru un caz, o ciornă sau un document, e un fișier în materialele lui, folderul \`materiale\` din \`caz.js arata\`; în răspuns spui ce e și unde), proiectele și livrabilele cu \`proiect.js\`, observațiile din Jurnalul Operațional cu \`jurnal.js\` (fiecare își spune subcomenzile la \`ajutor\`). Modelul îl citești cu \`model.js\` (\`harta\`, \`verifica\`) și îl schimbi doar la cererea omului de față. În memoria locului cauți întâi cu \`node "${PROGRAM}/cauta.js" "<întrebarea>"\`; consolidarea lucrează cu \`node "${PROGRAM}/consolidare.js"\`. Sertarele responsabilului (fișa, caietul, standardul) le deschizi cu \`node "${PROGRAM}/rol.js" <id> [--proces <proces> | --proiect <proiect>]\`. Un text în română care pleacă la oameni din afară (email, ofertă, document) îl treci întâi prin \`node "${PROGRAM}/limba.js" <fișier.md>\` și îl îndrepți după \`${PROGRAM}/limba/ro/umanizare.md\`; ghidul de scriere e în același folder.\n`;

// Harta organizației se face din model. Un model care nu se poate citi nu oprește pornirea: harta rămâne cea
// dinainte, iar sesiunea află de ce și cu ce comandă se văd problemele.
function hartaLaZi(loc) {
  try { scrieHartaOrganizatiei(loc); return ''; } catch (e) {
    return `founderOS: harta organizației (\`harta.md\`) n-a putut fi adusă la zi: ${e.message}. Problemele modelului le arată \`node "${PROGRAM}/model.js" verifica\`; spune-i omului într-un rând.\n`;
  }
}

// Al treilea sertar (§9): preferințele generale ale omului de la acest calculator, pe scurt, din locul lui personal.
function contextPreferinte(loc, cine) {
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) return '';
  const p = preferinte(personal);
  if (!p.randuri.length) return '';
  const rest = p.ramase ? `\n- … și încă ${p.ramase}, în același folder` : '';
  return `Preferințele lui ${cine.numeOm}, pe scurt; le urmezi în orice loc, iar detaliul fiecăreia e în \`${p.dir}/\`:\n${p.randuri.join('\n')}${rest}\n`;
}

// Capacitățile cerute de rolurile pornite ale locului (rândul `unelte` din fișă) pe care omul de la calculator nu
// le are conectate (§7): sesiunea îi spune omului, iar rolul lucrează fără ele și spune ce nu poate. O eroare aici nu
// oprește pornirea.
function capacitatiLipsa(loc) {
  try {
    const roluri = citesteRoluri(loc).filter((r) => !r.pregatit);
    return conectori.textLipsa(conectori.capacitatiLipsa(roluri, conectori.cunoscute(locPersonal(loc))), PROGRAM);
  } catch { return ''; }
}

// Un loc de repetiție (§16): ce se lucrează aici se pierde la refacerea copiei; în locul personal,
// fișele și caietele rolurilor personale sunt născute în v2 și rămân.
function repetitie(loc) {
  const date = parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'));
  if (date.repetitie !== true) return null;
  const baza = 'Repetiție: ce lucrezi aici se pierde la refacerea copiei.';
  return date.fel === 'personal' ? `${baza} Rămân doar fișele și caietele rolurilor personale.` : baza;
}

// Propunerea zilnică a onboardingului (din v1, `hooks/session-start.js`): doar în locul personal, cât minimul nu e
// gata, cel mult o dată pe zi pe acest calculator. Ziua ultimei propuneri stă local, în afara Git, lângă evidența
// captărilor (`.git/founderos-onboarding.json`). O eroare aici nu oprește pornirea.
const stareOnboarding = (loc) => path.join(loc, '.git', 'founderos-onboarding.json');
function onboardingulZilei(loc, azi = ziLocala()) {
  try {
    if (felulLocului(loc) !== 'personal') return '';
    const A = require('../../nucleu/agentul');
    let oferitLa = null;
    try { oferitLa = JSON.parse(fs.readFileSync(stareOnboarding(loc), 'utf8')).oferit || null; } catch { /* prima dată */ }
    const personaj = (citesteRoluri(loc).find((r) => r.id === 'personal-asistent') || {}).nume;
    const p = A.propunereaOnboardingului(A.mersulOnboardingului(loc), { azi, pauza: A.pauzaOnboardingului(loc), oferitLa, personaj: personaj || 'asistentul' });
    if (!p) return '';
    if (p.oferit && fs.existsSync(path.join(loc, '.git'))) fs.writeFileSync(stareOnboarding(loc), JSON.stringify({ oferit: azi }));
    return p.text;
  } catch { return ''; }
}

// Aplicația founderOS a locului, pornită la începutul sesiunii (Liviu, 22 nov.; §13), ca omul s-o aibă fără comandă.
// Doar cu un om de față: nu pe ceas (`FOUNDEROS_CEAS=1`, `dontAsk`, ca în `paza-email.js`), nu la o discuție de la
// distanță (apelantul ține firul; omul nu e la calculator). Nu în teste: `FOUNDEROS_FARA_INTERFATA=1`, iar procesele
// pornite din `node --test` au `NODE_TEST_CONTEXT`. Așteaptă cel mult ~2 s; o eroare lasă sesiunea fără rândul acesta.
const faraOm = (intrare, env) => env.FOUNDEROS_CEAS === '1' || intrare.permission_mode === 'dontAsk' || env.FOUNDEROS_SALVARE === 'apelant';
async function interfataLaPornire(loc, intrare = {}, { env = process.env, asigura = null, deschisa = null } = {}) {
  try {
    if (faraOm(intrare, env) || env.FOUNDEROS_FARA_INTERFATA === '1' || env.NODE_TEST_CONTEXT) return '';
    const r = await (asigura || require('../../interfata').asiguraInterfata)(loc);
    // Pagina, lângă chat (Liviu, 23 nov.; §13: chatul în stânga, pagina în dreapta, în browserul aplicației Claude).
    // Programul nu poate deschide panoul aplicației: îl deschide agentul, la primul lui răspuns, dacă sesiunea are
    // unealta și dacă omul n-are deja pagina deschisă undeva (o filă, panoul altui chat). Browserul calculatorului
    // nu se deschide de aici.
    if (r.stare === 'mergea' || r.stare === 'pornita') {
      let are = false;
      try { are = r.stare === 'mergea' && await (deschisa || require('../../interfata').paginaDeschisa)(r.port); } catch { are = false; }
      const pagina = are
        ? 'omul o are deja deschisă: nu o mai deschizi'
        : 'la primul tău răspuns, dacă ai unealta de browser a aplicației Claude (panoul de lângă chat), o deschizi acolo, fără să comentezi; fără unealtă, nu deschizi nimic';
      return `founderOS: aplicația founderOS a acestui loc merge la ${r.url} (${r.stare === 'mergea' ? 'mergea deja' : 'pornită acum'}); ${pagina}; adresa i-o dai omului când o cere.\n`;
    }
    if (r.stare === 'fara-port' || r.stare === 'fara-interfata') return `founderOS: aplicația founderOS a acestui loc n-a pornit (${r.motiv}); dacă omul o cere, îi spui de ce.\n`;
    return '';
  } catch { return ''; }
}

function citesteIntrarea() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

async function main() {
  const fel = process.argv[2];
  if (fel === 'dupa-sfarsit') {
    // procesul detașat pornit de „end”
    const loc = process.argv[3];
    const cine = omulDeAici(loc);
    captureazaRamase(loc, cine);
    // Discuția de la distanță (§10, „Salvările unui fir se strâng”): sesiunea pornită de un apelant (ușa) cu semnul
    // `FOUNDEROS_SALVARE=apelant`. Munca (un task, o observație, un fișier al unui caz) se salvează și pleacă acum;
    // conversația rămâne pe disc, iar apelantul o salvează o dată pe fir. Un răspuns care doar a vorbit nu trimite nimic.
    if (process.argv[4] === 'doar-munca') {
      const r = sincronizeaza(loc, { om: cine.om, mesaj: `Munca din discuția de la distanță, ${ziLocala()}, ${cine.numeOm}`, timeoutRetea: 30000, fara: CAI_CONVERSATIE, doarCuMunca: true });
      const T = taskImpacare(loc, r.variante || [], cine.om);
      if (T) sincronizeaza(loc, { om: cine.om, mesaj: `Taskul de împăcare: ${T.titlu}`, timeoutRetea: 30000, fara: CAI_CONVERSATIE });
      return;
    }
    sincronizeazaSiImpaca(loc, cine, `Conversația din ${ziLocala()}, ${cine.numeOm}`, 30000);
    return;
  }
  const intrare = citesteIntrarea();
  const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) return; // nu e un loc founderOS

  if (fel === 'start') {
    // rolurile venite din pachete cu aducere la zi se refac din sursa lor, dacă e pe acest calculator (§7);
    // o sursă care nu răspunde nu oprește pornirea
    try { aduceLaZiRolurile(loc); } catch { /* rămân cum sunt */ }
    // ce e al programului într-un loc, la zi înainte de adaptor: harta organizației, din model (`CLAUDE.md` o importă
    // doar dacă există), și pagina metodologiei
    const hartaOprita = hartaLaZi(loc);
    aduceMetodologia(loc);
    genereaza(loc);
    const cine = omulDeAici(loc);
    if (intrare.transcript_path) copiazaTranscrieri(loc, path.dirname(intrare.transcript_path));
    captureazaRamase(loc, cine);
    // O sincronizare care nu merge nu oprește pornirea: sesiunea își primește contextul și află că salvarea e oprită.
    let r;
    // La o discuție de la distanță (semnul apelantului), conversația rămâne pe disc și aici: altfel fiecare reluare a
    // firului ar lăsa un commit cu ea (proba din 21 nov.). Ce au trimis colegii se aduce oricum.
    const fara = process.env.FOUNDEROS_SALVARE === 'apelant' ? CAI_CONVERSATIE : [];
    try { r = sincronizeazaSiImpaca(loc, cine, `Salvare la pornirea sesiunii, ${cine.numeOm}`, 10000, fara); } catch (e) { r = { rezultat: 'oprit', motiv: e.message, variante: [] }; }
    const oprit = r.rezultat === 'oprit' ? `founderOS: salvarea și sincronizarea locului sunt oprite: ${r.motiv}. Spune-i omului; ce se lucrează acum rămâne doar pe acest calculator până se rezolvă.\n` : '';
    const offline = r.rezultat === 'offline' ? 'founderOS: GitHub nu răspunde acum; ce se lucrează se salvează pe acest calculator și pleacă la prima sincronizare reușită. Spune-i omului într-un rând.\n' : '';
    // al doilea loc personal pe calculator: agenții lui nu s-au scris (13)
    const refuz = felulLocului(loc) === 'personal' ? refuzPersonal(loc) : null;
    const personal2 = refuz ? `${refuz} Spune-i omului într-un rând.\n` : '';
    // o ușă instalată și oprită (§10, S86): pe un rând, o dată pentru fiecare oprire
    const usiOprite = require('../../nucleu/usa').textOprite(locPersonal(loc));
    // după sincronizare: serverul își aduce și el locul la zi când pornește, sub același lacăt
    const aplicatia = await interfataLaPornire(loc, intrare);
    const context = CONTEXT + aplicatia + contextPreferinte(loc, cine) + capacitatiLipsa(loc) + hartaOprita + personal2 + oprit + offline + raportVariante(r.variante || [], r.impacare) + raportUnite(r.unite) + raportInlocuiri(loc, cine) + onboardingulZilei(loc) + usiOprite;
    const rep = repetitie(loc);
    if (!rep) { process.stdout.write(context); return; }
    process.stdout.write(JSON.stringify({
      systemMessage: rep,
      hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `${context}Locul acesta e o repetiție. Primul rând al primului tău răspuns din sesiune e, cuvânt cu cuvânt: „${rep}”\n` },
    }));
  } else if (fel === 'end') {
    if (!intrare.transcript_path || !fs.existsSync(intrare.transcript_path)) return;
    copiazaSesiunea(loc, intrare.transcript_path);
    const doarMunca = process.env.FOUNDEROS_SALVARE === 'apelant' ? ['doar-munca'] : [];
    spawn(process.execPath, [__filename, 'dupa-sfarsit', loc, ...doarMunca], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}

if (require.main === module) {
  main().catch((e) => { process.stderr.write(`founderOS: ${e.message}\n`); });
}

module.exports = { sincronizeazaSiImpaca, radacina, copiazaTranscrieri, captureazaRamase, raportVariante, raportUnite, raportInlocuiri, contextPreferinte, onboardingulZilei, interfataLaPornire };
