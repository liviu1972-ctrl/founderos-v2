#!/usr/bin/env node
'use strict';
// Paza pe destinatar a trimiterii pe email (22 nov.; §11, „Mesajul către omul locului nu e acțiune externă”; §10,
// „Canalele către om”). Un hook `PreToolUse` al programului, pe uneltele de trimitere ale conectorilor de cont
// (`trimite-email` din `actiuni.yaml`: la Gmail, send_message, reply, forward), în orice sesiune și în rulările autonome.
// Asistentul îi poate scrie omului pe email prin Gmail, fără acord; adresa n-o alege modelul, ci o verifică programul:
//  - o trimitere nouă (send_message) sau o redirecționare (forward) ale cărei adrese (către, cc, bcc) sunt toate ale
//    omului (`email:` din `membri.yaml` al locului personal) trece fără acord: nu e acțiune externă;
//  - altfel, într-o rulare autonomă (`dontAsk`, ceasul) e refuzată, afară de o activitate care are `trimite-email` în
//    `unelte_permise` (atunci decide lista ei, ca până acum);
//  - altfel, într-o sesiune, rămâne regula din `drepturi.yaml` al omului: „refuză” refuză, „întreabă” cere acordul.
// Regulile din setări (`ask`, `deny`) trec peste orice „allow” al unui hook (documentația Claude Code), de aceea pentru
// aceste unelte programul nu mai scrie reguli: regula omului o aplică hook-ul, cu aceeași acțiune. Un răspuns la un fir
// (reply) nu se socotește către om: destinatarii lui vin din fir, nu din cerere. O ciornă trimisă (draftId) nici ea.
// O eroare a pazei nu lasă trimiterea să treacă: într-o rulare autonomă o refuză, într-o sesiune cere acordul.

const fs = require('fs');
const path = require('path');

const AUTONOM = (intrare, env) => intrare.permission_mode === 'dontAsk' || env.FOUNDEROS_CEAS === '1';

// Uneltele păzite: numele scurte ale uneltelor de trimitere ale conectorilor de cont (`trimite-email`).
function unelte(pachete) {
  return [...new Set(pachete.filter((p) => p.forma === 'cont').flatMap((p) => p.actiuni['trimite-email'] || []))].sort();
}
const scurt = (nume) => String(nume || '').replace(/^mcp__.*?__/, '');

// Adresele unei trimiteri (către, cc, bcc), cu litere mici; null dacă nu se pot ști din cerere.
function destinatari(unealta, input) {
  if (!['send_message', 'forward'].includes(unealta) || !input || typeof input !== 'object' || input.draftId) return null;
  const toate = [];
  for (const k of ['to', 'cc', 'bcc']) {
    const v = input[k];
    if (v === undefined || v === null) continue;
    const l = Array.isArray(v) ? v : [v];
    for (const x of l) {
      if (typeof x !== 'string') return null;
      // „Nume <adresa>” sau mai multe adrese într-un șir: fiecare adresă contează
      const m = x.match(/[^\s<>,;"']+@[^\s<>,;"']+/g);
      if (!m) return null;
      toate.push(...m.map((a) => a.toLowerCase()));
    }
  }
  return toate.length ? toate : null;
}

// Hotărârea, fără efecte: { decizie: 'allow' | 'deny' | 'ask' | null, motiv }.
function decide(intrare, { adrese = [], drepturi = { refuza: [], intreaba: [] }, pazite = [], env = process.env } = {}) {
  const u = scurt(intrare.tool_name);
  if (!/^mcp__/.test(String(intrare.tool_name || '')) || !pazite.includes(u)) return { decizie: null, motiv: 'nu e o trimitere pe email' };
  const d = destinatari(u, intrare.tool_input);
  if (d && adrese.length && d.every((a) => adrese.includes(a))) return { decizie: 'allow', motiv: 'founderOS: emailul merge doar la omul locului (adresele lui din membri.yaml), deci nu e o trimitere în afară (§11).' };
  const refuza = (drepturi.refuza || []).includes('trimite-email');
  if (AUTONOM(intrare, env)) {
    if (env.FOUNDEROS_EMAIL_PERMIS === '1' && !refuza) return { decizie: null, motiv: 'activitatea are trimite-email în unelte_permise' };
    return { decizie: 'deny', motiv: `founderOS: într-o rulare fără om, emailul pleacă doar la omul locului${adrese.length ? ` (${adrese.join(', ')})` : ''}; ${d ? `aici: ${d.join(', ')}` : 'aici destinatarii nu se pot verifica din cerere'}. Nu încerca altă cale: notează ce n-ai trimis.` };
  }
  if (refuza) return { decizie: 'deny', motiv: 'founderOS: trimiterea pe email e la „refuză” în drepturile omului (drepturi.yaml); doar emailurile către el însuși trec.' };
  if ((drepturi.intreaba || []).includes('trimite-email')) return { decizie: 'ask', motiv: 'founderOS: trimiterea pe email cere acordul omului (drepturi.yaml).' };
  return { decizie: null, motiv: 'trimite-email nu e numit în drepturi: după modul sesiunii' };
}

function iesire(decizie, motiv) {
  if (!decizie) return '';
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decizie, permissionDecisionReason: motiv } });
}

function ruleaza(text, env = process.env) {
  let intrare = {};
  try { intrare = JSON.parse(text || '{}'); } catch { intrare = {}; }
  try {
    const C = require('../../nucleu/conectori');
    const O = require('../../nucleu/catre-om');
    const { locPersonal } = require('../../nucleu/structura');
    const { citesteDrepturi } = require('./genereaza');
    const cwd = intrare.cwd || process.cwd();
    const personal = locPersonal(cwd);
    const exista = fs.existsSync(path.join(personal, 'loc.yaml'));
    const r = decide(intrare, { adrese: exista ? O.adreseOm(personal) : [], drepturi: citesteDrepturi(personal), pazite: unelte(C.toate(exista ? personal : null)), env });
    return { cod: 0, iesire: iesire(r.decizie, r.motiv) };
  } catch (e) {
    // o eroare nu lasă trimiterea să treacă: refuz într-o rulare fără om, acord într-o sesiune
    if (!/^mcp__.*__(send_message|reply|forward)$/.test(String(intrare.tool_name || ''))) return { cod: 0, iesire: '' };
    if (AUTONOM(intrare, env)) return { cod: 2, eroare: `founderOS: paza emailului n-a putut verifica destinatarii (${e.message}); trimiterea nu pleacă.` };
    return { cod: 0, iesire: iesire('ask', `founderOS: paza emailului n-a putut verifica destinatarii (${e.message}); cere acordul.`) };
  }
}

if (require.main === module) {
  let t = '';
  process.stdin.on('data', (d) => { t += d; });
  process.stdin.on('end', () => {
    const r = ruleaza(t);
    if (r.eroare) process.stderr.write(`${r.eroare}\n`);
    if (r.iesire) process.stdout.write(`${r.iesire}\n`);
    process.exit(r.cod);
  });
}

module.exports = { decide, destinatari, unelte, ruleaza, scurt };
