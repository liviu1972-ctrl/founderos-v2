#!/usr/bin/env node
'use strict';
// Hook-urile Claude ale unui loc (§18: cel mult trei). Folosire, din `.claude/settings.json`:
//   node hook.js start   SessionStart: agenții la zi, conversațiile rămase (și ale sesiunilor închise forțat), aducerea modificărilor
//   node hook.js end     SessionEnd: copia brută în arhivă, apoi conversia și trimiterea, în fundal
// SessionEnd are un buget scurt, deci acolo doar se copiază fișierul; restul rulează detașat.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { genereaza } = require('./genereaza');
const { aduceLaZiRolurile } = require('../../nucleu/pachet-rol');
const { capteaza } = require('../../nucleu/conversatii');
const { sincronizeaza } = require('../../nucleu/sincronizare');
const { sarcinaImpacare } = require('../../nucleu/sarcini');
const { omulDeAici } = require('../../nucleu/om');
const { radacina, locPersonal } = require('../../nucleu/locuri');
const { preferinte } = require('../../nucleu/memorie');
const { parseaza } = require('../../nucleu/yaml');

const PROGRAM = path.resolve(__dirname, '..', '..').replace(/\\/g, '/');

// Sincronizează și, dacă au rămas variante, lasă sarcina de împăcare (salvată la sincronizarea următoare).
function sincronizeazaSiImpaca(loc, cine, mesaj, timeoutRetea) {
  const r = sincronizeaza(loc, { om: cine.om, mesaj, timeoutRetea });
  const S = sarcinaImpacare(loc, r.variante || [], cine.om);
  if (S) sincronizeaza(loc, { om: cine.om, mesaj: `Sarcina de împăcare: ${S.titlu}`, timeoutRetea });
  return { ...r, impacare: S };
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
  const sarcina = impacare ? ` Sarcina de împăcare: \`${impacare.cale}\`.` : '';
  return `founderOS: la sincronizare, aceleași fișiere s-au schimbat și aici, și pe GitHub. Ambele variante sunt păstrate, una lângă alta; spune-i omului.${sarcina}\n${lista}\n`;
}

// Sarcinile unite singure la sincronizare se spun doar când același câmp s-a schimbat în ambele părți:
// atunci a rămas varianta mai nouă, iar cealaltă e în istoricul sarcinii.
function raportUnite(unite) {
  const cu = (unite || []).filter((u) => u.suprapuneri.length);
  if (!cu.length) return '';
  const lista = cu.map((u) => `- „${u.titlu}” (\`${u.cale}\`): ${[...new Set(u.suprapuneri.map((s) => s.unde))].join(', ')}`).join('\n');
  return `founderOS: la sincronizare, aceste sarcini au fost schimbate și aici, și de un coleg, în același loc. A rămas varianta mai nouă, iar cealaltă e în istoricul sarcinii; spune-i omului într-un rând.\n${lista}\n`;
}

// Ce află sesiunea la pornire, pe scurt: unde e programul, cum se lucrează cu sarcinile și cum se caută în memorie.
const CONTEXT = `founderOS: programul e în ${PROGRAM}. Sarcinile se creează și se schimbă doar cu \`node "${PROGRAM}/sarcini.js"\` (vezi \`node "${PROGRAM}/sarcini.js" ajutor\`), nu cu editarea fișierelor, ca să rămână versiunea și istoricul. În memoria locului cauți întâi cu \`node "${PROGRAM}/cauta.js" "<întrebarea>"\`; consolidarea lucrează cu \`node "${PROGRAM}/consolidare.js"\`. Fișa și caietul responsabilului le deschizi cu \`node "${PROGRAM}/rol.js" <id> [--proiect <proiect>]\`. Un text în română care pleacă la oameni din afară (email, ofertă, document) îl treci întâi prin \`node "${PROGRAM}/limba.js" <fișier.md>\` și îl îndrepți după \`${PROGRAM}/limba/ro/umanizare.md\`; ghidul de scriere e în același folder.\n`;

// Al treilea sertar (§9): preferințele generale ale omului de la acest calculator, pe scurt, din locul lui personal.
function contextPreferinte(loc, cine) {
  const personal = locPersonal(loc);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) return '';
  const p = preferinte(personal);
  if (!p.randuri.length) return '';
  const rest = p.ramase ? `\n- … și încă ${p.ramase}, în același folder` : '';
  return `Preferințele lui ${cine.numeOm}, pe scurt; le urmezi în orice loc, iar detaliul fiecăreia e în \`${p.dir}/\`:\n${p.randuri.join('\n')}${rest}\n`;
}

// Un loc de repetiție (§16): ce se lucrează aici se pierde la refacerea copiei; în locul personal,
// fișele și caietele rolurilor personale sunt născute în v2 și rămân.
function repetitie(loc) {
  const date = parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'));
  if (date.repetitie !== true) return null;
  const baza = 'Repetiție: ce lucrezi aici se pierde la refacerea copiei.';
  return date.fel === 'personal' ? `${baza} Rămân doar fișele și caietele rolurilor personale.` : baza;
}

function citesteIntrarea() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function main() {
  const fel = process.argv[2];
  if (fel === 'dupa-sfarsit') {
    // procesul detașat pornit de „end”
    const loc = process.argv[3];
    const cine = omulDeAici(loc);
    captureazaRamase(loc, cine);
    sincronizeazaSiImpaca(loc, cine, `Conversația din ${new Date().toISOString().slice(0, 10)}, ${cine.numeOm}`, 30000);
    return;
  }
  const intrare = citesteIntrarea();
  const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) return; // nu e un loc founderOS

  if (fel === 'start') {
    // rolurile venite din pachete cu aducere la zi se refac din sursa lor, dacă e pe acest calculator (§7);
    // o sursă care nu răspunde nu oprește pornirea
    try { aduceLaZiRolurile(loc); } catch { /* rămân cum sunt */ }
    genereaza(loc);
    const cine = omulDeAici(loc);
    if (intrare.transcript_path) copiazaTranscrieri(loc, path.dirname(intrare.transcript_path));
    captureazaRamase(loc, cine);
    // O sincronizare care nu merge nu oprește pornirea: sesiunea își primește contextul și află că salvarea e oprită.
    let r;
    try { r = sincronizeazaSiImpaca(loc, cine, `Salvare la pornirea sesiunii, ${cine.numeOm}`, 10000); } catch (e) { r = { rezultat: 'oprit', motiv: e.message, variante: [] }; }
    const oprit = r.rezultat === 'oprit' ? `founderOS: salvarea și sincronizarea locului sunt oprite: ${r.motiv}. Spune-i omului; ce se lucrează acum rămâne doar pe acest calculator până se rezolvă.\n` : '';
    const offline = r.rezultat === 'offline' ? 'founderOS: GitHub nu răspunde acum; ce se lucrează se salvează pe acest calculator și pleacă la prima sincronizare reușită. Spune-i omului într-un rând.\n' : '';
    const context = CONTEXT + contextPreferinte(loc, cine) + oprit + offline + raportVariante(r.variante || [], r.impacare) + raportUnite(r.unite);
    const rep = repetitie(loc);
    if (!rep) { process.stdout.write(context); return; }
    process.stdout.write(JSON.stringify({
      systemMessage: rep,
      hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `${context}Locul acesta e o repetiție. Primul rând al primului tău răspuns din sesiune e, cuvânt cu cuvânt: „${rep}”\n` },
    }));
  } else if (fel === 'end') {
    if (!intrare.transcript_path || !fs.existsSync(intrare.transcript_path)) return;
    copiazaSesiunea(loc, intrare.transcript_path);
    spawn(process.execPath, [__filename, 'dupa-sfarsit', loc], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}

if (require.main === module) {
  try { main(); } catch (e) { process.stderr.write(`founderOS: ${e.message}\n`); }
}

module.exports = { radacina, copiazaTranscrieri, captureazaRamase, raportVariante, raportUnite, contextPreferinte };
