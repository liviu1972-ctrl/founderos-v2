'use strict';
// Plasa regulilor (raportul 93; docs/memoria-organizatiei.md §3, §4; hotărârea 6 a lui Liviu: „o regulă o spune doar
// responsabilul ei”). Ziua, sesiunea scrie în `reguli.md` și în `standard.md` doar la vorba responsabilului (AGENTS.md).
// Dacă a scris totuși la vorba altcuiva, somnul o vede, fără model: commiturile de după ultimul somn care au schimbat
// regulamentul sau standardul unui proces (ori al unui proiect), al căror autor nu răspunde de el, dau o observație
// pentru responsabil, adunată pe subiect (un subiect pe om și pe fișier), cu rândurile schimbate. Fișierul nu se atinge.
//
//   deVazut(loc)                → [{ commit, scurt, data, fisier, element, autor: { id, nume }, randuri }]
//   observa(loc, scrieri, j)    → observațiile scrise ({ id, adaugata }), cu rândul lor în nota somnului

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { cale } = require('./structura');
const { membrul } = require('./om');

const MAX_RANDURI = 6;
const scurt = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

function git(loc, args) {
  const r = spawnSync('git', ['-C', loc, ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  return r.status === 0 ? String(r.stdout || '') : null;
}

// Ce element obligă un fișier: regulamentul → organizația; standardul unui proces sau al unui proiect → acela.
function elementul(fisier) {
  if (fisier === cale.reguli()) return 'organizatie';
  let m = /^operational\/procese\/([a-z0-9][a-z0-9-]{0,63})\/standard\.md$/.exec(fisier);
  if (m) return `proces:${m[1]}`;
  m = /^crestere\/proiecte\/([a-z0-9][a-z0-9-]{0,63})\/standard\.md$/.exec(fisier);
  return m ? `proiect:${m[1]}` : null;
}

const CAI = () => [cale.reguli(), ':(glob)operational/procese/*/standard.md', ':(glob)crestere/proiecte/*/standard.md'];

// Commitul ultimului somn salvat: ultimul care a atins `memorie/somn/`. Fără niciunul, plasa nu are de unde începe.
const ultimulSomn = (loc) => (git(loc, ['log', '-1', '--format=%H', '--', cale.somn()]) || '').trim() || null;

// Observațiile (deschise sau închise) care numesc deja un commit: plasa nu-l spune a doua oară, chiar dacă somnul de
// azi n-a fost încă salvat.
function commituriSpuse(loc) {
  const s = new Set();
  const dir = path.join(loc, cale.jurnal());
  const umbla = (d) => { let e = []; try { e = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of e) { const p = path.join(d, x.name); if (x.isDirectory()) umbla(p); else if (x.name.endsWith('.md')) { let t = ''; try { t = fs.readFileSync(p, 'utf8'); } catch { /* ilizibil */ } for (const m of t.matchAll(/commitul `([0-9a-f]{7,40})`/g)) s.add(m[1].slice(0, 7)); } } };
  umbla(dir);
  return s;
}

// Rândurile schimbate de un commit într-un fișier: „+ …” și „− …”, fără rândurile goale.
function randurile(loc, commit, fisier) {
  const out = git(loc, ['show', '--format=', '--unified=0', '--no-color', commit, '--', fisier]) || '';
  return out.split(/\r?\n/).filter((r) => /^[+-]/.test(r) && !/^(\+\+\+|---) /.test(r) && r.slice(1).trim()).map((r) => `${r[0] === '+' ? '+' : '−'} ${scurt(r.slice(1), 160)}`);
}

function deVazut(loc) {
  if (!fs.existsSync(path.join(loc, '.git'))) return [];
  const baza = ultimulSomn(loc);
  if (!baza) return [];
  const log = git(loc, ['log', '--no-merges', '--reverse', '--format=%H%x09%an%x09%ad', '--date=short', `${baza}..HEAD`, '--', ...CAI()]);
  if (!log || !log.trim()) return [];
  const R = require('./responsabil');
  const spuse = commituriSpuse(loc);
  const out = [];
  for (const rand of log.trim().split(/\r?\n/)) {
    const [commit, an, data] = rand.split('\t');
    if (!commit || spuse.has(commit.slice(0, 7))) continue;
    const m = membrul(loc, an);
    const autor = m ? { id: String(m.id), nume: String(m.nume || m.id) } : { id: null, nume: an || 'cineva necunoscut' };
    const fisiere = (git(loc, ['diff-tree', '--no-commit-id', '--name-only', '-r', commit, '--', ...CAI()]) || '').split(/\r?\n/).filter(Boolean);
    for (const fisier of fisiere) {
      const element = elementul(fisier);
      if (!element) continue;
      let raspunde = false;
      try { raspunde = Boolean(autor.id) && R.raspunde(loc, element, autor.id); } catch { raspunde = false; }
      if (raspunde) continue;
      const randuri = randurile(loc, commit, fisier);
      if (!randuri.length) continue;
      out.push({ commit, scurt: commit.slice(0, 7), data, fisier, element, autor, randuri });
    }
  }
  return out;
}

const numeFisier = (element) => (element === 'organizatie' ? 'regulament' : `standardul ${element.replace(':', 'ului ')}`);
const prenume = (n) => String(n || '').split(/\s+/)[0];

// O observație pe om și pe fișier, adunată: una deschisă pe același subiect primește constatarea nouă.
function observa(loc, scrieri, j) {
  const J = require('./jurnal');
  const R = require('./responsabil');
  const scrise = [];
  for (const s of scrieri) {
    const resp = (() => { try { return R.responsabil(loc, s.element); } catch { return {}; } })();
    const numeResp = resp.om ? String((membrul(loc, resp.om) || {}).nume || resp.om) : 'responsabilul organizației';
    const unde = numeFisier(s.element);
    const randuri = s.randuri.slice(0, MAX_RANDURI);
    const rest = s.randuri.length - randuri.length;
    const text = `${s.autor.nume} a scris în ${unde} (\`${s.fisier}\`), commitul \`${s.scurt}\` din ${s.data}, fără să răspundă de el; de ${unde} răspunde ${numeResp}, iar o regulă se scrie doar cu vorba responsabilului. Fișierul a rămas cum l-a lăsat commitul. Rândurile schimbate:\n\n${randuri.map((r) => `    ${r}`).join('\n')}${rest > 0 ? `\n\n(și încă ${rest})` : ''}`;
    let r;
    try {
      r = J.aduna(loc, {
        subiect: `regulă scrisă în ${unde} de ${prenume(s.autor.nume)}`, text, fel: 'neconformitate', despre: s.element === 'organizatie' ? null : s.element,
        ...(s.autor.id ? { vorbe: [{ om: s.autor.id, text: scurt(randuri.filter((x) => x.startsWith('+')).map((x) => x.slice(2)).join(' ') || randuri[0].slice(2), 300) }] } : {}),
      }, { de: 'sistem' });
    } catch (e) { j.rand(`regula scrisă în ${unde} de ${s.autor.nume} (commitul \`${s.scurt}\`): observația nu s-a putut scrie (${e.message})`); continue; }
    j.rand(`regulă scrisă în ${unde} de ${s.autor.nume}, care nu răspunde de el (commitul \`${s.scurt}\`, ${s.randuri.length} ${s.randuri.length === 1 ? 'rând schimbat' : 'rânduri schimbate'}): observația ${r.observatie.id}${r.adaugata ? ', adăugată la cea deschisă' : ''}, pentru ${numeResp}; \`${s.fisier}\` nu s-a atins`);
    scrise.push({ id: r.observatie.id, adaugata: r.adaugata });
  }
  return scrise;
}

module.exports = { deVazut, observa, elementul };
