#!/usr/bin/env node
'use strict';
// Hook-urile Claude ale unui loc (§18: puține, fiecare cu rostul lui; aici pornirea și sfârșitul; frâna ceasului e
// `frana.js`, paza pe destinatar a emailului e `paza-email.js`). Folosire, din `.claude/settings.json`:
//   node hook.js start   SessionStart: hărțile, metodologia și agenții la zi, conversațiile rămase (și ale sesiunilor închise forțat), aducerea modificărilor;
//                        în locul personal, propunerea zilnică a onboardingului cât minimul nu e gata; aplicația
//                        founderOS a locului, pornită dacă nu merge (doar cu om de față), cu adresa ei în context;
//                        memoria (docs/memoria-agentilor.md §6): în locul personal extrasul din profil și „pe de rost”
//                        al asistentului, copia lipsă; somnul pus unde lipsește; într-o organizație, „ale tale”, întâi
//                        (memoria organizației §10, §11); ce a notat somnul și rulările căzute sunt în starea locului
//   node hook.js end     SessionEnd: copia brută în arhivă (și a unei sesiuni pornite dintr-un subfolder al locului),
//                        apoi conversia, nota discuției legată de conversația ei, starea locului refăcută și trimiterea,
//                        în fundal. Amândouă urcă dintr-un subfolder până la locul care îl cuprinde.
//   node hook.js stop    Stop, doar în cloud, în discuția omului: conversația, starea și trimiterea pe GitHub, la
//                        sfârșitul fiecărui răspuns (§8 „Discuția omului în cloud”); pe calculator, nimic.
//   node hook.js dupa-unealta  PostToolUse, doar în cloud, în discuția omului: locul salvat și trimis după o unealtă
//                        care l-a schimbat (fără conversație și fără stare); pe calculator, nimic.
// SessionEnd are un buget scurt, deci acolo doar se copiază fișierul; restul rulează detașat.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { genereaza, refuzPersonal } = require('./genereaza');
const { aduceLaZiRolurile } = require('../../nucleu/pachet-rol');
const { capteaza, noteleScrise, leagaNota } = require('../../nucleu/conversatii');
const { sincronizeaza } = require('../../nucleu/sincronizare');
const { taskImpacare } = require('../../nucleu/taskuri');
const { omulDeAici } = require('../../nucleu/om');
const { radacina, locPersonal, felulLocului, ziLocala, cale } = require('../../nucleu/structura');
const { preferinte, laPornire } = require('../../nucleu/memorie');
const { scrieHartaOrganizatiei, aduceMetodologia, citesteRoluri, numeInText } = require('../../nucleu/harta');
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
// ale sesiunilor care nu s-au închis curat (aplicație închisă forțat, calculator oprit), și pe ale sesiunilor pornite
// dintr-un subfolder al locului, pe care platforma le ține într-un folder al lor (ca în v1, `alOS`).
function copiazaTranscrieri(loc, dirPlatforma) {
  if (!dirPlatforma || !fs.existsSync(dirPlatforma)) return;
  const din = (dir, cuCwd) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.jsonl')) { if (!cuCwd || alLocului(path.join(dir, e.name), loc)) copiazaSesiunea(loc, path.join(dir, e.name)); }
      else if (e.isDirectory() && !cuCwd) copiazaSubagentii(loc, dir, e.name); // și ai unei sesiuni al cărei fișier a dispărut
    }
  };
  din(dirPlatforma, false);
  for (const d of subfoldereleLocului(loc, dirPlatforma)) din(d, true);
}

// Folderele platformei ale sesiunilor pornite din locul însuși sau dintr-un subfolder al lui: Claude Code le numește
// după cale, cu orice caracter în afară de litere și cifre înlocuit cu „-”. Un alt loc cu nume care începe la fel
// (`proba` și `proba-2`) are același început, deci fiecare transcriere de acolo se ia doar dacă a lucrat în loc.
const codProiect = (dir) => path.resolve(dir).replace(/[^a-zA-Z0-9]/g, '-');
function subfoldereleLocului(loc, dirPlatforma) {
  const proiecte = path.dirname(dirPlatforma);
  const cod = codProiect(loc).toLowerCase();
  let toate = [];
  try { toate = fs.readdirSync(proiecte, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return []; }
  return toate.map((d) => path.join(proiecte, d.name))
    .filter((d) => path.resolve(d) !== path.resolve(dirPlatforma) && (path.basename(d).toLowerCase() === cod || path.basename(d).toLowerCase().startsWith(`${cod}-`)));
}

// Transcrierea a lucrat în loc: folderul ei de lucru (`cwd`, din primele rânduri) e locul sau un subfolder al lui.
function alLocului(caleJsonl, loc) {
  let inceput = '';
  try { const fd = fs.openSync(caleJsonl, 'r'); const b = Buffer.alloc(65536); const n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); inceput = b.toString('utf8', 0, n); } catch { return false; }
  for (const linie of inceput.split('\n')) {
    let e;
    try { e = JSON.parse(linie); } catch { continue; }
    if (typeof e.cwd !== 'string') continue;
    const r = path.relative(path.resolve(loc), path.resolve(e.cwd));
    return !r.startsWith('..') && !path.isAbsolute(r);
  }
  return false;
}

// Copia brută se înlocuiește doar cu o transcriere mai nouă și cel puțin la fel de mare: una micșorată (din v1: după
// compactare sau o reluare, platforma poate lăsa un fișier mai mic) nu strică ce s-a captat deja.
const maiNoua = (sursa, tinta) => {
  if (!fs.existsSync(tinta)) return true;
  const s = fs.statSync(sursa);
  const t = fs.statSync(tinta);
  return t.mtimeMs < s.mtimeMs && s.size >= t.size;
};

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
      const agent = agentul(abs);
      const rel = capteaza(abs, { loc, ...cine, sursa: sursaRel(loc, abs), agent });
      if (rel) scrise.push(rel);
      // nota discuției scrisă în sesiune își numește conversația (memoria organizației §11)
      if (rel && !agent) for (const nota of noteleScrise(fs.readFileSync(abs, 'utf8'), loc)) leagaNota(loc, nota, rel);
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

// Ce află sesiunea la pornire, pe scurt: unde e programul și cum se cheamă comenzile lui. Ce face fiecare comandă
// (execuția, modelul, căutarea, sertarele) spune `AGENTS.md`; aici rămâne doar ce nu e acolo: calea, materialele
// cazului (S77, 21 nov.) și verificarea limbii (11 nov.).
const CONTEXT = `founderOS: programul e în ${PROGRAM}; comenzile lui (\`task.js\`, \`caz.js\`, \`proiect.js\`, \`jurnal.js\`, \`model.js\`, \`cauta.js\`, \`rol.js\`, \`consolidare.js\`, \`limba.js\`) le chemi cu \`node "${PROGRAM}/<comanda>"\`; fiecare își spune subcomenzile la \`ajutor\`. Ce produci pentru un caz (o ciornă, un document) e un fișier în materialele lui (\`caz.js arata\`); în răspuns spui ce e și unde. Un text în română care pleacă la oameni din afară îl treci întâi prin \`limba.js <fișier.md>\` și îl îndrepți după \`${PROGRAM}/limba/ro/umanizare.md\` (ghidul de scriere e alături).\n`;

// Marginea pornirii (D §6, din v1 `hooks/lib/common.js`): textul final, cu tot cu nota tăierii, nu trece de `max`,
// fără jumătate de caracter. Ce încarcă pornirea e mărginit pe bucăți; tăierea e doar plasa. Funcția stă lângă starea
// locului (`nucleu/stare.js`), ca s-o folosească și `CLAUDE.md` la regulamentul tăiat.
const { MARGINI } = require('../../nucleu/trepte');
const stareaLocului = require('../../nucleu/stare');
const { incadreaza } = stareaLocului;

// „Ale tale” (memoria organizației §10): ce e al omului de la calculator, întâi, înaintea stării. La prima sesiune a
// zilei, omul vede aici și rândurile lui de dimineață (§6), în aceeași margine, și când are procesul dimineții: pagina
// lui nu mai citește organizațiile (§19, 128). Doar cu om de față. O eroare aici nu oprește pornirea.
function contextAleTale(loc, cine, { cuDimineata = false } = {}) {
  let dimineata = null;
  if (cuDimineata) { try { const D = require('../../nucleu/dimineata'); dimineata = D.randPornire(D.laPornire(loc, cine.om)); } catch { dimineata = null; } }
  try { return stareaLocului.aleTale(loc, cine.om, { numeOm: cine.numeOm, dimineata }); } catch { return ''; }
}

// În locul personal, la prima sesiune a zilei (raportul 93): câte rânduri de dimineață are omul în organizațiile lui și
// comanda care le arată. Organizațiile se aduc întâi, fără salvare, ca să se vadă ce a scris somnul pe calculatorul
// administratorului. Doar cu om de față; o eroare aici nu oprește pornirea.
function contextDimineataPersonal(loc, cine) {
  try {
    if (felulLocului(loc) !== 'personal') return '';
    const D = require('../../nucleu/dimineata');
    const adu = (org) => sincronizeaza(org, { om: cine.om, cuSalvare: false, mesaj: 'Înaintea rândurilor de dimineață: depozitul adus', timeoutRetea: 10000 });
    return D.randPornirePersonal(D.laPornirePersonal(loc, cine.om, { adu })) || '';
  } catch { return ''; }
}

// Starea locului o face programul (§10), înainte ca sesiunea să se salveze: la sfârșitul sesiunii și al rulărilor.
function refaStarea(loc) {
  try { stareaLocului.refa(loc); } catch (e) { process.stderr.write(`founderOS: starea locului n-a putut fi refăcută: ${e.message}\n`); }
}

// În locul personal (D §6 „Dimineața”): extrasul din profil și „pe de rost” al asistentului, fără cozi, cele mai
// întărite întâi, cât încap împreună în marginea lor; restul vine când se deschide rolul.
function contextMemorie(loc, cine) {
  try {
    if (felulLocului(loc) !== 'personal') return '';
    const m = laPornire(loc);
    const parti = [];
    if (m.extras) parti.push(`Despre ${cine.numeOm}, pe scurt:\n${m.extras}\n`);
    if (m.note.length) parti.push(`Pe de rost, ale asistentului, cele mai întărite întâi${m.ramase ? `; încă ${m.ramase} cu \`rol.js personal-asistent\`` : ''}:\n${m.note.map((t) => `- ${t}`).join('\n')}\n`);
    return parti.join('');
  } catch { return ''; }
}

// Ce a notat somnul azi-noapte (D §6): sesiunea știe câte și le spune la cerere. Doar când a notat ceva. De la memoria
// organizației (§10), rândul îl are starea făcută de program („Ultimul somn”), deci pornirea nu-l mai repetă.
function contextSomn(loc) {
  try {
    const { n } = require('../../nucleu/somn').ceAmInvatat(loc);
    return n > 0 ? `founderOS: azi-noapte somnul a notat ${n === 1 ? 'un lucru' : `${n} lucruri`} (\`consolidare.js invatat\`); le spui omului când le cere.\n` : '';
  } catch { return ''; }
}

// Un loc fără depozit la distanță (sincronizarea: „local”) are memoria doar pe acest calculator (D §10). Nu într-o
// repetiție și nu fără om de față; o dată pe zi, la prima pornire a zilei în loc (ca propunerea onboardingului, ziua
// stă local, în `.git/founderos-copie.json`; raportul 77).
const stareCopie = (loc) => path.join(loc, '.git', 'founderos-copie.json');
function contextCopie(loc, r, faraOmDeFata, azi = ziLocala()) {
  if (r.rezultat !== 'local' || faraOmDeFata) return '';
  try { if (JSON.parse(fs.readFileSync(stareCopie(loc), 'utf8')).spus === azi) return ''; } catch { /* prima dată */ }
  try { if (fs.existsSync(path.join(loc, '.git'))) fs.writeFileSync(stareCopie(loc), JSON.stringify({ spus: azi })); } catch { /* se spune și data viitoare */ }
  const cum = felulLocului(loc) === 'personal'
    ? 'Copia: „Copia pe GitHub a locului personal”, în `roluri/personal-asistent/indrumari/onboarding.md`; legarea, cu `instaleaza.js copie <adresa>`'
    : 'Copia: locul se leagă de un depozit GitHub al organizației';
  return `founderOS: memoria acestui loc stă doar pe acest calculator, fără copie pe GitHub; spune-i omului într-un rând. ${cum}.\n`;
}

// Rulările ceasului nu mai stau în starea încărcată (D §6): un rând, doar când una a căzut sau așteaptă. De la memoria
// organizației (§10), rândul îl are starea făcută de program („Rulările căzute”), deci pornirea nu-l mai repetă.
function contextRulari(loc) {
  try {
    const l = require('../../nucleu/ceas').cazute(loc);
    if (!l.length) return '';
    const fel = { esuata: 'a căzut', asteapta: 'așteaptă' };
    return `founderOS: din rulările ceasului, ${l.slice(0, 3).map((x) => `${x.id} ${fel[x.rezultat]} (${x.inceput.slice(0, 10)})`).join(', ')}${l.length > 3 ? ` și încă ${l.length - 3}` : ''}; detaliul e în \`memorie/rulari/\` și în aplicație.\n`;
  } catch { return ''; }
}

// Somnul locului, pus într-un loc care încă nu-l are, sau scos de la rolul de care era agățat (înainte de 24 nov.), cu
// commitul lui: altfel l-ar lua salvarea de la pornire, cu alt nume.
function somnulPeLoc(loc) {
  try {
    const C = require('../../nucleu/consolidare');
    const r = C.punePeLoc(loc);
    const t = C.rand(loc, r);
    if (t) C.salveaza(loc, r);
    return t ? `founderOS: ${t} Spune-i omului într-un rând.\n` : '';
  } catch { return ''; }
}

// Procesele asistentului (dimineața, seara), în locul personal, aduse la forma de acum cât procedura lor n-a schimbat-o
// omul, cu commitul lor (26 nov.): `git pull` aduce programul, nu și copia din loc.
function proceseleLaZi(loc) {
  if (felulLocului(loc) !== 'personal') return '';
  try {
    const t = require('../../nucleu/instalare').aduProceseleLaZi(loc);
    return t ? `founderOS: ${t} Spune-i omului într-un rând.\n` : '';
  } catch { return ''; }
}

// Îndrumările asistentului (`roluri/personal-asistent/indrumari/`), în locul personal, aduse din program la fiecare
// pornire, cu commitul lor: altfel, după un `git pull` al programului, asistentul ar lucra după îndrumările de la
// instalare (raportul 147b, 11). O aducere care nu merge nu oprește pornirea. Întoarce rândul, sau ''.
function indrumarileLaZi(loc) {
  if (felulLocului(loc) !== 'personal') return '';
  try { return require('../../instaleaza').aduIndrumari(loc) || ''; } catch { return ''; }
}

// Harta organizației se face din model. Un model care nu se poate citi nu oprește pornirea: harta rămâne cea
// dinainte, iar sesiunea află de ce și cu ce comandă se văd problemele.
function hartaLaZi(loc) {
  try { scrieHartaOrganizatiei(loc); return ''; } catch (e) {
    return `founderOS: harta organizației (\`harta.md\`) n-a putut fi adusă la zi: ${e.message}. Problemele modelului le arată \`node "${PROGRAM}/model.js" verifica\`; spune-i omului într-un rând.\n`;
  }
}

// Ce a adus sincronizarea de la colegi (procese, roluri, proiecte noi) intră în hărți abia după ea, iar Claude Code a
// citit `CLAUDE.md`, cu hărțile importate, înaintea hook-ului (proba 122: asistentul colegului spunea că organizația
// n-are proiecte, deși fondatoarea făcuse strategia, proiectul și primul proces). Hărțile se refac, iar sesiunea află
// că cele citite sunt de dinainte.
function hartileDupaAducere(loc, n) {
  const oprita = hartaLaZi(loc);
  try { genereaza(loc); } catch { /* rămân hărțile de la începutul pornirii */ }
  return `${oprita}founderOS: la pornire ${n === 1 ? 'a venit un commit' : `au venit ${n} commituri`} din depozit (munca colegilor), după ce ai citit hărțile din instrucțiuni: \`harta.md\`, \`roluri/harta.md\` și \`memorie/stare.md\` pot fi altele acum. Le citești din nou înainte să spui ce e în loc sau ce s-a schimbat.\n`;
}

// Al treilea sertar (§9): preferințele generale ale omului de la acest calculator, pe scurt, din locul lui personal.
function contextPreferinte(loc, cine) {
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) return '';
  const p = preferinte(personal);
  if (!p.randuri.length) return '';
  const rest = p.ramase ? `\n- … și încă ${p.ramase}, în același folder` : '';
  // în locul personal, calea față de loc; în altul, a locului personal de pe acest calculator
  const dir = path.resolve(personal) === path.resolve(loc) ? cale.preferinte() : p.dir;
  return `Preferințele lui ${cine.numeOm}, pe scurt; le urmezi în orice loc, iar detaliul fiecăreia e în \`${dir}/\`:\n${p.randuri.join('\n')}${rest}\n`;
}

// Capacitățile cerute de rolurile pornite ale locului (rândul `unelte` din fișă) pe care omul de la calculator nu
// le are conectate (§7): sesiunea îi spune omului, iar rolul lucrează fără ele și spune ce nu poate. O eroare aici nu
// oprește pornirea.
// Proba 122: Drive-ul (`fisiere`, cerută de agentul Yobi) e un pas „dacă vrei” al nivelului 1, iar fiecare sesiune din
// organizație îl spunea. O capacitate pe care o acoperă un asemenea pas (`drive`, `whatsapp`) se spune cel mult o dată
// pe zi pe acest calculator (ca rândul copiei pe GitHub; ziua stă în `.git/founderos-capacitati.json` al locului
// personal), doar cu omul de față, și deloc când omul a spus că nu-l vrea (`instaleaza.js noteaza <pas> --nu-vreau`).
const stareCapacitati = (personal) => path.join(personal, '.git', 'founderos-capacitati.json');
function capacitatiLipsa(loc, { faraOmDeFata = false, azi = ziLocala() } = {}) {
  try {
    const roluri = citesteRoluri(loc).filter((r) => !r.pregatit).map((r) => ({ ...r, nume: numeInText(r) }));
    const personal = locPersonal(loc);
    const I = require('../../nucleu/instalare');
    const dacaVrei = new Set(I.NIVELURI[1].filter((p) => p.optional === true).map((p) => p.id));
    const note = I.note(personal);
    let spus = {};
    try { spus = JSON.parse(fs.readFileSync(stareCapacitati(personal), 'utf8')).spus || {}; } catch { /* prima dată */ }
    const deSpus = [];
    // un conector al organizației declarat la alt om nu-l trimite pe omul de față să-l instaleze (13 dec.)
    const conturi = (parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8')) || {}).conturi_de_serviciu || [];
    const lipsa = conectori.capacitatiLipsa(roluri, conectori.cunoscute(personal), undefined, { conturi, om: omulDeAici(loc).om }).filter((x) => {
      const pas = x.pachete.find((p) => dacaVrei.has(p));
      if (!pas) return true;
      if ((note[pas] && note[pas].nu_vreau === true) || faraOmDeFata || spus[pas] === azi) return false;
      deSpus.push(pas);
      x.dacaVrei = pas;
      return true;
    });
    if (deSpus.length && fs.existsSync(path.join(personal, '.git'))) {
      try { fs.writeFileSync(stareCapacitati(personal), JSON.stringify({ spus: { ...spus, ...Object.fromEntries(deSpus.map((p) => [p, azi])) } })); } catch { /* se spune și data viitoare */ }
    }
    // un conector instalat cu o versiune mai nouă pe calculator (13 dec.): doar cu omul de față, care o poate aduce
    let noi = '';
    if (!faraOmDeFata) { try { noi = conectori.textVersiuniNoi(conectori.versiuniNoi(personal), PROGRAM); } catch { /* fără rând */ } }
    return conectori.textLipsa(lipsa, PROGRAM) + noi;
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
// O ușă instalată și oprită (§10, S86): pe un rând, o dată pentru fiecare oprire, doar într-o sesiune cu omul de față.
// O sesiune pe ceas nu are cui s-o spună, dar o marca drept spusă: ușa Slack moartă pe 5 dec., la 0:29, n-a ajuns la
// Liviu în nicio sesiune din chat, cel mai probabil fiindcă o rulare pe ceas o „spusese” înainte.
function usiOpriteLaPornire(loc, cuOm, { env = process.env } = {}) {
  return cuOm ? require('../../nucleu/usa').textOprite(locPersonal(loc), { env }) : '';
}
// Unde se deschide aplicația (7 dec.; `deschidere` în setările omului): `claude` (implicit) sau `browser`. La o eroare,
// cea implicită.
function deschidereaAleasa(loc) {
  try { return require('../../nucleu/setari').citeste(loc).deschidere; } catch { return 'claude'; }
}
async function interfataLaPornire(loc, intrare = {}, { env = process.env, asigura = null, deschisa = null, deschide = null, deschidere = null, cerePanou = null } = {}) {
  try {
    if (faraOm(intrare, env) || env.FOUNDEROS_FARA_INTERFATA === '1' || env.NODE_TEST_CONTEXT) return '';
    // 13 dec.: un server dinaintea aducerii la zi a programului se repornește (`repornita`); nu dintr-o sesiune pornită
    // din pagină, care și-ar reporni serverul care o ține
    const r = await (asigura || require('../../interfata').asiguraInterfata)(loc, { faraRepornire: env.FOUNDEROS_SURSA === 'pagina' });
    const merge = r.stare === 'mergea' || r.stare === 'pornita' || r.stare === 'repornita';
    const unde = deschidere || deschidereaAleasa(loc);
    // Lângă chat (7 dec., hotărârea lui Liviu; `nucleu/deschidere.js`): programul nu poate deschide panoul aplicației Claude;
    // pune cererea pe sesiune, iar frâna de la intrare o dă agentului la primul mesaj al omului. Nu într-o sesiune
    // pornită din pagină și nu într-o execuție fără om (`CLAUDE_CODE_SESSION_ATTENDED=0`, ca în v1): n-au panou.
    if (unde === 'claude' && merge) {
      if (env.FOUNDEROS_SURSA !== 'pagina' && env.CLAUDE_CODE_SESSION_ATTENDED !== '0') {
        try { (cerePanou || require('../../nucleu/deschidere').cere)(loc, { sesiune: intrare.session_id, url: r.url }); } catch { /* fără cerere, adresa rămâne în context */ }
      }
    }
    // Browserul calculatorului (Liviu, 23 nov.: „deschid chat nou și nu se deschide browserul”), doar la `browser`: se
    // deschide la adresa aplicației doar dacă omul n-o are deja într-o filă, ca un chat nou să nu adune file. Nu se
    // așteaptă și nu oprește nimic.
    // După o repornire, fila deschisă se reîncarcă singură (cheia veche, `camp: 'cheie'`): nu se deschide alta.
    if (unde === 'browser' && merge) {
      try {
        const I = require('../../interfata');
        const are = r.stare === 'repornita' ? !!r.aveaPagina : r.stare === 'mergea' && await (deschisa || I.paginaDeschisa)(r.port);
        if (!are) Promise.resolve((deschide || I.deschideBrowser)(r.url)).catch(() => {});
      } catch { /* fără browser, adresa rămâne în context */ }
    }
    const cum = { mergea: 'mergea deja', pornita: 'pornită acum', repornita: 'repornită acum, cu programul adus la zi' };
    if (merge) return `founderOS: aplicația founderOS a acestui loc merge la ${r.url} (${cum[r.stare]}); i-o dai omului când o cere.\n`;
    if (r.stare === 'fara-port' || r.stare === 'fara-interfata') return `founderOS: aplicația founderOS a acestui loc n-a pornit (${r.motiv}); dacă omul o cere, îi spui de ce.\n`;
    return '';
  } catch { return ''; }
}

// Locul care cuprinde un folder: el însuși sau cel mai apropiat părinte cu `loc.yaml`; null dacă nu e niciunul.
function loculDin(dir) {
  let d = path.resolve(dir);
  for (;;) {
    if (fs.existsSync(path.join(d, 'loc.yaml'))) return d;
    const sus = path.dirname(d);
    if (sus === d) return null;
    d = sus;
  }
}

// ---------- În cloud (ceasul în cloud, §8a punctele 3 și 10) ----------

const inCloud = (env = process.env) => { try { return require('../../nucleu/ceas').inCloud(env); } catch { return false; } };

// Pornirea în cloud: clona locului stă singură, fără rădăcină, loc personal, arhivă, uși sau pagină, iar sesiunea e a
// ceasului (sau o rulare pornită de el). Nu se regenerează nimic (fișierele generate le scrie calculatorul; agentul unei
// rulări îl scrie `ceas.js agent`) și nu se sincronizează (clona e proaspătă; `incepe` aduce locul). Doar unirea pe
// rânduri a fișierelor ceasului și contextul scurt al programului.
// Discuția omului în cloud (11 dec., §8): sesiunea poate fi și a omului, pornită de el din Claude Code pe web. Ce află
// la pornire, scurt: ramura, salvarea făcută de program (după fiecare unealtă care scrie și la sfârșitul răspunsului) și
// ce face cu mesajul verificării platformei, dacă totuși apare (a doua probă: răspunsul repetat). Pornirea nu știe
// încă dacă sesiunea e a ceasului (semnul îl pune frâna, la primul mesaj), deci rândul e scris pentru discuția cu omul.
const SALVARE_CLOUD = 'node .claude/founderos.js hook stop < /dev/null';
const CONTEXT_CLOUD = `founderOS, în discuția cu omul: locul lucrează pe ramura principală. Programul salvează locul și îl trimite pe GitHub singur, după fiecare unealtă care scrie și la sfârșitul fiecărui răspuns: nu faci commit, nu rescrii niciun commit, nu împingi nimic de mână. Dacă verificarea platformei scrie totuși că sunt schimbări nesalvate, fișiere neurmărite, commituri netrimise sau „Unverified”, nu-ți repeți răspunsul, nu adaugi explicații și nu-i spui omului nimic despre mesaj: verifici o dată cu \`git status -sb\`, rulezi \`${SALVARE_CLOUD}\` doar dacă a rămas ceva și închei cu un singur cuvânt: „Salvat.”\n`;

function pornireInCloud(loc) {
  try { require('../../nucleu/harta').unesteCaietele(loc); } catch { /* rămâne cum e */ }
  return `${CONTEXT}founderOS: sesiune în cloud; comenzile programului merg și prin lansatorul locului: \`node .claude/founderos.js <comanda> …\`.\n${CONTEXT_CLOUD}`;
}

// Omul din cloud: cel al ceasului (administratorul agenților, omul locului personal), al cărui nume îl poartă clona.
function omulDinCloud(loc, env) {
  const om = require('../../nucleu/ceas').omulCeasului(loc, env);
  const m = require('../../nucleu/om').membrul(loc, om);
  return { om, numeOm: m && m.nume ? String(m.nume) : om };
}
const eSesiuneaCeasului = (loc, intrare, env) => { try { return require('./frana').eSesiuneaCeasului(loc, intrare, env); } catch { return true; } };

// Salvarea de la sfârșitul fiecărui răspuns, în discuția omului din cloud (hook-ul `Stop`, 11 dec.): containerul poate
// muri fără SessionEnd, iar verificarea platformei cere locul salvat și trimis. Conversația se păstrează, starea se
// reface, apoi locul pleacă pe GitHub. În sesiunea ceasului și în rulările lui nu face nimic. Chemat de mână, fără
// intrarea unui hook (`hook stop < /dev/null`), salvează la fel. Nu scrie nimic pe stdout; erorile, un rând pe stderr.
// Hook-urile `Stop` pornesc deodată: al platformei verifică locul (sub o secundă), al nostru îl salvează. Salvarea pune
// întâi conversația în loc, deci, pornită pe loc, verificarea ar vedea fișiere nesalvate făcute chiar de ea și i-ar
// scrie sesiunii la fiecare răspuns. De aceea salvarea pornită de hook așteaptă puțin, ca verificarea să vadă locul cum
// l-a lăsat răspunsul. Chemată de mână, nu așteaptă. `FOUNDEROS_ASTEPTARE_STOP` (ms) e pentru teste.
function asteaptaVerificareaPlatformei(intrare = {}, env = process.env) {
  if (intrare.hook_event_name !== 'Stop') return 0;
  const spus = Number(env.FOUNDEROS_ASTEPTARE_STOP);
  const ms = Number.isFinite(spus) && env.FOUNDEROS_ASTEPTARE_STOP !== undefined && env.FOUNDEROS_ASTEPTARE_STOP !== '' ? Math.max(0, spus) : 2000;
  if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  return ms;
}

function stopInCloud(loc, intrare = {}, { env = process.env } = {}) {
  const deMana = !intrare.hook_event_name && !intrare.session_id;
  if (!deMana && eSesiuneaCeasului(loc, intrare, env)) return null;
  if (deMana && env.FOUNDEROS_CEAS === '1') return null;
  const cine = omulDinCloud(loc, env);
  const out = { conversatii: [], sincronizare: null };
  const t = intrare.transcript_path;
  try { if (t && fs.existsSync(t)) { copiazaSesiunea(loc, t); out.conversatii = captureazaRamase(loc, cine); } } catch (e) { process.stderr.write(`founderOS: conversația n-a putut fi păstrată: ${e.message}\n`); }
  refaStarea(loc);
  try { out.sincronizare = sincronizeazaSiImpaca(loc, cine, `Conversația din ${ziLocala()}, ${cine.numeOm}`, 30000); } catch (e) { out.sincronizare = { rezultat: 'oprit', motiv: e.message }; }
  const r = out.sincronizare || {};
  if (['oprit', 'offline', 'ocupat'].includes(r.rezultat)) process.stderr.write(`founderOS: locul n-a putut fi trimis pe GitHub la sfârșitul răspunsului (${r.rezultat}${r.motiv ? `: ${r.motiv}` : ''}).\n`);
  return out;
}

// Salvarea după fiecare unealtă care scrie, în discuția omului din cloud (hook-ul `PostToolUse`, hotărârea G, 11 dec.):
// verificarea platformei pornește odată cu hook-ul nostru `Stop` și vede locul cum l-a lăsat răspunsul (a doua probă:
// un task făcut din linia de comandă și o notă scrisă de mână, neurmărite, i-au adus sesiunii mesajul și un tur în
// plus). Așa că locul se salvează și pleacă pe GitHub imediat după unealta care l-a schimbat. Întâi o verificare
// ieftină, fără rețea: nimic nesalvat și nimic netrimis față de ramura urmărită → nimic. Conversația și starea rămân
// ale hook-ului `Stop`. Două unelte în paralel pornesc două hook-uri: cât lacătul sincronizării e ținut, așteaptă (cel
// mult ~20 s), apoi se uită din nou dacă mai e ceva de salvat. În sesiunea ceasului și în rulările lui nu face nimic.
// Nimic pe stdout; ce n-a mers, un rând pe stderr. `FOUNDEROS_ASTEPTARE_UNEALTA` (ms, pasul așteptării) e pentru teste.
const dormi = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
function areDeSalvat(loc) {
  const { git } = require('../../nucleu/sincronizare');
  const st = git(loc, ['status', '--porcelain'], { timeout: 15000 });
  if (st.cod !== 0) return false;
  if (st.out.trim()) return true;
  const ramura = git(loc, ['symbolic-ref', '--quiet', '--short', 'HEAD']).out.trim();
  if (!ramura) return false;
  for (const ref of ['@{u}', `refs/remotes/origin/${ramura}`]) {
    const n = git(loc, ['rev-list', '--count', `${ref}..HEAD`]);
    if (n.cod === 0) return Number(n.out.trim() || 0) > 0;
  }
  return false;
}
function dupaUnealtaInCloud(loc, intrare = {}, { env = process.env, dorm = dormi } = {}) {
  if (eSesiuneaCeasului(loc, intrare, env)) return null;
  if (!areDeSalvat(loc)) return null;
  const spus = Number(env.FOUNDEROS_ASTEPTARE_UNEALTA);
  const pas = env.FOUNDEROS_ASTEPTARE_UNEALTA !== undefined && env.FOUNDEROS_ASTEPTARE_UNEALTA !== '' && Number.isFinite(spus) ? Math.max(0, spus) : 500;
  const lacat = path.join(loc, '.git', 'founderos-sync.lock');
  const pana = Date.now() + 20000;
  const cine = omulDinCloud(loc, env);
  let r = null;
  for (;;) {
    if (fs.existsSync(lacat) && Date.now() < pana) { dorm(pas); if (!areDeSalvat(loc)) return { sincronizare: r }; continue; }
    try { r = sincronizeazaSiImpaca(loc, cine, `Conversația din ${ziLocala()}, ${cine.numeOm}`, 15000); } catch (e) { r = { rezultat: 'oprit', motiv: e.message }; }
    if (r.rezultat !== 'ocupat' || Date.now() >= pana) break;
    dorm(pas);
    if (!areDeSalvat(loc)) break;
  }
  if (['oprit', 'offline'].includes(r.rezultat) || (r.rezultat === 'ocupat' && areDeSalvat(loc))) process.stderr.write(`founderOS: locul n-a putut fi trimis pe GitHub după unealtă (${r.rezultat}${r.motiv ? `: ${r.motiv}` : ''}); îl trimite salvarea de la sfârșitul răspunsului.\n`);
  return { sincronizare: r };
}

// Sfârșitul în cloud: containerul moare odată cu sesiunea, deci totul se face pe loc, înainte de ieșire. Sesiunea
// ceasului (nu o rulare pornită de el, cu FOUNDEROS_CEAS=1) încheie „esuata” o rulare rămasă în lucru; conversația se
// păstrează în memoria locului doar dacă modelul a lucrat (o bătaie oprită de frână nu scrie nimic); apoi locul pleacă
// pe GitHub, doar dacă e ceva de trimis. Rularea pornită de ceas doar își păstrează conversația: o trimite `incheie`.
// Discuția omului (o sesiune al cărei id nu e în semnul pus de frână, 11 dec.) nu încheie nicio rulare: își păstrează
// conversația și se salvează ca pe calculator, „Conversația din <zi>, <om>”.
function sfarsitInCloud(loc, intrare = {}, { env = process.env, acum = new Date() } = {}) {
  const R = require('../../nucleu/ceas');
  const out = { incheiata: null, conversatii: [], sincronizare: null };
  const rulare = env.FOUNDEROS_CEAS === '1';
  const aCeasului = eSesiuneaCeasului(loc, intrare, env);
  const cine = omulDinCloud(loc, env);
  if (!aCeasului) {
    const s = stopInCloud(loc, { ...intrare, hook_event_name: intrare.hook_event_name || 'SessionEnd' }, { env });
    return { ...out, ...(s || {}), omul: true };
  }
  if (!rulare) {
    try { out.incheiata = R.incheieRamasa(loc, { acum }); } catch (e) { process.stderr.write(`founderOS: rularea rămasă n-a putut fi încheiată: ${e.message}\n`); }
  }
  const t = intrare.transcript_path;
  let lucrat = false;
  try { lucrat = !!t && fs.existsSync(t) && /"type"\s*:\s*"assistant"/.test(fs.readFileSync(t, 'utf8')); } catch { lucrat = false; }
  if (lucrat) {
    try { copiazaSesiunea(loc, t); out.conversatii = captureazaRamase(loc, cine); } catch (e) { process.stderr.write(`founderOS: conversația n-a putut fi păstrată: ${e.message}\n`); }
  }
  if (rulare || (!out.incheiata && !out.conversatii.length)) return out;
  refaStarea(loc);
  try { out.sincronizare = sincronizeazaSiImpaca(loc, cine, out.incheiata ? `Rularea ceasului: ${R.idLoc(loc)}/${out.incheiata.id}, esuata (${out.incheiata.motiv})` : `Conversația ceasului din cloud, ${ziLocala()}`, 30000); } catch (e) { out.sincronizare = { rezultat: 'oprit', motiv: e.message }; }
  return out;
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
    refaStarea(loc);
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
  const pornit = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  // o sesiune pornită dintr-un subfolder al locului e a locului (ca în v1), la pornire și la sfârșit: se urcă până la
  // `loc.yaml` (memoria organizației §11)
  const loc = loculDin(pornit) || pornit;
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) return; // nu e un loc founderOS

  if (inCloud()) {
    if (fel === 'start') process.stdout.write(incadreaza(pornireInCloud(loc), MARGINI.contextPornire, 'fișierele locului'));
    else if (fel === 'end') sfarsitInCloud(loc, intrare);
    else if (fel === 'stop') {
      asteaptaVerificareaPlatformei(intrare);
      try { stopInCloud(loc, intrare); } catch (e) { process.stderr.write(`founderOS: salvarea de la sfârșitul răspunsului n-a mers: ${e.message}\n`); }
    } else if (fel === 'dupa-unealta') {
      try { dupaUnealtaInCloud(loc, intrare); } catch (e) { process.stderr.write(`founderOS: salvarea după unealtă n-a mers: ${e.message}\n`); }
    }
    return;
  }
  // pe calculator salvează sfârșitul sesiunii; lansatorul nici nu pornește programul pentru `stop` și `dupa-unealta`
  if (fel === 'stop' || fel === 'dupa-unealta') return;

  if (fel === 'start') {
    // rolurile venite din pachete cu aducere la zi se refac din sursa lor, dacă e pe acest calculator (§7);
    // o sursă care nu răspunde nu oprește pornirea
    try { aduceLaZiRolurile(loc); } catch { /* rămân cum sunt */ }
    // ce e al programului într-un loc, la zi înainte de adaptor: harta organizației, din model (`CLAUDE.md` o importă
    // doar dacă există), și pagina metodologiei
    const hartaOprita = hartaLaZi(loc);
    aduceMetodologia(loc);
    indrumarileLaZi(loc);
    genereaza(loc);
    const rep = repetitie(loc);
    // somnul locului unde lipsește sau e încă la un rol (cu commitul lui), și starea fără secțiunea veche a ceasului, pe
    // care o salvează sincronizarea de mai jos
    const somnPus = rep ? '' : somnulPeLoc(loc) + proceseleLaZi(loc);
    try { require('../../nucleu/ceas').scoateRularileDinStare(loc); } catch { /* starea rămâne cum e */ }
    // 19 dec. (punctul 6): în locul personal, numele organizațiilor omului, ținute minte în `setari.yaml` când lista s-a
    // schimbat, ca rularea din cloud să pună și ea locul propunerilor
    if (!rep) { try { require('../../nucleu/destinatii').tineMinte(loc); } catch { /* rămâne lista de dinainte */ } }
    const cine = omulDeAici(loc);
    if (intrare.transcript_path) copiazaTranscrieri(loc, path.dirname(intrare.transcript_path));
    captureazaRamase(loc, cine);
    // O sincronizare care nu merge nu oprește pornirea: sesiunea își primește contextul și află că salvarea e oprită.
    let r;
    // La o discuție de la distanță (semnul apelantului), conversația rămâne pe disc și aici: altfel fiecare reluare a
    // firului ar lăsa un commit cu ea (proba din 21 nov.). Ce au trimis colegii se aduce oricum.
    const fara = process.env.FOUNDEROS_SALVARE === 'apelant' ? CAI_CONVERSATIE : [];
    try { r = sincronizeazaSiImpaca(loc, cine, `Salvare la pornirea sesiunii, ${cine.numeOm}`, 10000, fara); } catch (e) { r = { rezultat: 'oprit', motiv: e.message, variante: [] }; }
    const dupaAducere = r.adus > 0 ? hartileDupaAducere(loc, r.adus) : '';
    const oprit = r.rezultat === 'oprit' ? `founderOS: salvarea și sincronizarea locului sunt oprite: ${r.motiv}. Spune-i omului; ce se lucrează acum rămâne doar pe acest calculator până se rezolvă.\n` : '';
    const offline = r.rezultat === 'offline' ? 'founderOS: GitHub nu răspunde acum; ce se lucrează se salvează pe acest calculator și pleacă la prima sincronizare reușită. Spune-i omului într-un rând.\n' : '';
    // al doilea loc personal pe calculator: agenții lui nu s-au scris (13)
    const refuz = felulLocului(loc) === 'personal' ? refuzPersonal(loc) : null;
    const personal2 = refuz ? `${refuz} Spune-i omului într-un rând.\n` : '';
    // după sincronizare: serverul își aduce și el locul la zi când pornește, sub același lacăt
    const aplicatia = await interfataLaPornire(loc, intrare);
    const copie = contextCopie(loc, r, !!rep || faraOm(intrare, process.env));
    const cuOm = !rep && !faraOm(intrare, process.env);
    const usiOprite = usiOpriteLaPornire(loc, cuOm);
    const context = CONTEXT + aplicatia + contextAleTale(loc, cine, { cuDimineata: cuOm }) + (cuOm ? contextDimineataPersonal(loc, cine) : '') + contextPreferinte(loc, cine) + contextMemorie(loc, cine) + copie + somnPus + capacitatiLipsa(loc, { faraOmDeFata: !cuOm }) + hartaOprita + dupaAducere + personal2 + oprit + offline + raportVariante(r.variante || [], r.impacare) + raportUnite(r.unite) + raportInlocuiri(loc, cine) + onboardingulZilei(loc) + usiOprite;
    const unde = 'fișierele locului';
    if (!rep) { process.stdout.write(incadreaza(context, MARGINI.contextPornire, unde)); return; }
    const final = `Locul acesta e o repetiție. Primul rând al primului tău răspuns din sesiune e, cuvânt cu cuvânt: „${rep}”\n`;
    process.stdout.write(JSON.stringify({
      systemMessage: rep,
      hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `${incadreaza(context, MARGINI.contextPornire - final.length, unde)}${final}` },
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

module.exports = { indrumarileLaZi, pornireInCloud, sfarsitInCloud, stopInCloud, dupaUnealtaInCloud, asteaptaVerificareaPlatformei, CONTEXT_CLOUD, sincronizeazaSiImpaca, radacina, copiazaTranscrieri, captureazaRamase, loculDin, raportVariante, raportUnite, raportInlocuiri, contextPreferinte, contextMemorie, contextSomn, contextCopie, contextRulari, contextAleTale, contextDimineataPersonal, refaStarea, onboardingulZilei, interfataLaPornire, usiOpriteLaPornire, incadreaza, CONTEXT };
