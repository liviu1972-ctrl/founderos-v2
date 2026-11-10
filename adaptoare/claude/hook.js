#!/usr/bin/env node
'use strict';
// Hook-urile Claude ale unui loc (§18: cel mult trei). Folosire, din `.claude/settings.json`:
//   node hook.js start   SessionStart: agenții la zi, conversațiile rămase, aducerea modificărilor
//   node hook.js end     SessionEnd: copia brută în arhivă, apoi conversia și trimiterea, în fundal
// SessionEnd are un buget scurt, deci acolo doar se copiază fișierul; restul rulează detașat.

const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { genereaza } = require('./genereaza');
const { capteaza, slug } = require('../../nucleu/conversatii');
const { sincronizeaza } = require('../../nucleu/sincronizare');

function omulDeAici() {
  let nume = process.env.FOUNDEROS_OM || '';
  try { if (!nume) nume = execFileSync('git', ['config', 'user.name'], { encoding: 'utf8' }).trim(); } catch { /* fără identitate */ }
  return { om: slug(nume || 'necunoscut'), numeOm: nume || 'Omul' };
}

// C:\founderos\firme\yobi → C:\founderos ; C:\founderos\personal → C:\founderos
function radacina(loc) {
  const parinte = path.dirname(loc);
  return path.basename(parinte).toLowerCase() === 'firme' ? path.dirname(parinte) : parinte;
}
const dirArhiva = (loc) => path.join(radacina(loc), 'arhiva', path.basename(loc), 'conversatii');
const sursaRel = (loc, f) => path.relative(radacina(loc), f).split(path.sep).join('/');
const evidenta = (loc) => path.join(loc, '.git', 'founderos-captate.json');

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
      const rel = capteaza(abs, { loc, ...cine, sursa: sursaRel(loc, abs) });
      if (rel) scrise.push(rel);
      vazute[f] = mtime;
    } catch (e) {
      process.stderr.write(`founderOS: n-am putut capta ${f}: ${e.message}\n`);
    }
  }
  fs.writeFileSync(evidenta(loc), JSON.stringify(vazute));
  return scrise;
}

function raportVariante(variante) {
  if (!variante.length) return '';
  const lista = variante.map((v) => `- \`${v.cale}\`: varianta de aici e în \`${v.varianta}\``).join('\n');
  return `founderOS: la sincronizare, aceleași fișiere s-au schimbat și aici, și pe GitHub. Ambele variante sunt păstrate, una lângă alta; spune-i omului și împăcați-le împreună:\n${lista}\n`;
}

function citesteIntrarea() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function main() {
  const fel = process.argv[2];
  if (fel === 'dupa-sfarsit') {
    // procesul detașat pornit de „end”
    const loc = process.argv[3];
    const cine = omulDeAici();
    captureazaRamase(loc, cine);
    sincronizeaza(loc, { om: cine.om, mesaj: `Conversația din ${new Date().toISOString().slice(0, 10)}, ${cine.numeOm}` });
    return;
  }
  const intrare = citesteIntrarea();
  const loc = path.resolve(process.env.CLAUDE_PROJECT_DIR || intrare.cwd || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) return; // nu e un loc founderOS

  if (fel === 'start') {
    genereaza(loc);
    const cine = omulDeAici();
    captureazaRamase(loc, cine);
    const r = sincronizeaza(loc, { om: cine.om, mesaj: `Salvare la pornirea sesiunii, ${cine.numeOm}`, timeoutRetea: 10000 });
    process.stdout.write(raportVariante(r.variante || []));
  } else if (fel === 'end') {
    if (!intrare.transcript_path || !fs.existsSync(intrare.transcript_path)) return;
    const dir = dirArhiva(loc);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(intrare.transcript_path, path.join(dir, path.basename(intrare.transcript_path)));
    spawn(process.execPath, [__filename, 'dupa-sfarsit', loc], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}

if (require.main === module) {
  try { main(); } catch (e) { process.stderr.write(`founderOS: ${e.message}\n`); }
}

module.exports = { radacina, captureazaRamase, raportVariante };
