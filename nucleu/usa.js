'use strict';
// Ușa unui conector propriu (§10, „Ușa, piesă a unui conector propriu”; §19, 73): un proces care stă pornit pe
// calculatorul omului, ascultă un serviciu (Slack) și pornește discuții ale omului prin discuția de la distanță
// (`sesiune-interfata.js`, `discutie`). Declarată în `pachet.yaml` (`usa: server/usa.js`). Programul o pornește, o
// oprește și îi spune starea; ușa însăși nu ține muncă și nu are o evidență a ei.
//
// Ce exportă fișierul ușii: `porneste({ dir, chei, program, date, jurnal })` → `{ opreste() }`, promisiuni. `chei`:
// cheile ei din `.env` al locului personal (cele numite la `chei` în `pachet.yaml`; `PREFIX_*` = toate cele care încep
// așa). Ele nu intră în mediul procesului, ca sesiunile pornite de ușă să nu le moștenească.
//
// Starea stă în profilul omului, lângă datele conectorului (`%USERPROFILE%\.founderos\v2\<id>\usa.json`, în afara Git;
// `FOUNDEROS_<ID>_DIR` o mută, la probe): pid-ul, când a pornit, ultimul semn de viață (la un minut) și, la oprire,
// când și de ce. Așa `conector.js stare` spune dacă merge și de când, iar hook-ul de pornire află că o ușă instalată e
// oprită (în v1, pe 6 oct., ușa a stat oprită zile întregi fără nicio urmă).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const C = require('./conectori');

const PROGRAM = path.resolve(__dirname, '..');
const VIU_MS = 60 * 1000;
const PREA_VECHI_MS = 3 * VIU_MS; // fără semn de viață atâta timp: oprită, chiar dacă pid-ul există (alt proces)

const dirDate = (id, env = process.env) => {
  const k = `FOUNDEROS_${String(id).toUpperCase().replace(/-/g, '_')}_DIR`;
  return env[k] ? path.resolve(env[k]) : path.join(os.homedir(), '.founderos', 'v2', id);
};
const caiUsa = (id, env) => { const d = dirDate(id, env); return { dir: d, stare: path.join(d, 'usa.json'), opreste: path.join(d, 'usa.opreste'), jurnal: path.join(d, 'usa.log'), spus: path.join(d, 'usa.spus.json'), reporniri: path.join(d, 'usa.reporniri.json') }; };
const citesteJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function scrieJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2));
  fs.renameSync(tmp, f);
}
const traieste = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// Conectorii instalați la om care au ușă.
const cuUsa = (personal) => C.instalatiLa(personal).filter((p) => p.forma === 'propriu' && p.usa);

// { id, nume, merge, deCand, oprita: { la, motiv } | null, niciodata, pid }
function stare(p, { env = process.env, acum = Date.now() } = {}) {
  const s = citesteJson(caiUsa(p.id, env).stare);
  const baza = { id: p.id, nume: p.nume };
  if (!s) return { ...baza, merge: false, deCand: null, oprita: null, niciodata: true, pid: null };
  const viu = Date.parse(s.viu || s.pornita);
  const merge = !s.oprita && Number.isInteger(s.pid) && traieste(s.pid) && acum - viu < PREA_VECHI_MS;
  if (merge) return { ...baza, merge: true, deCand: s.pornita, oprita: null, niciodata: false, pid: s.pid };
  // oprită: cum a spus ea, sau, dacă procesul a murit fără să spună, de la ultimul semn de viață
  const la = s.oprita || s.viu || s.pornita;
  return { ...baza, merge: false, deCand: la, oprita: { la, motiv: s.motiv || (s.oprita ? null : 'procesul s-a oprit fără să spună de ce (calculatorul oprit, o eroare)') }, niciodata: false, pid: null };
}

// Cheile ușii din `.env` al locului personal: cele numite; `PREFIX_*` le ia pe toate care încep așa.
function cheiUsa(dirInstalat) {
  const p = C.citeste(dirInstalat);
  const env = C.citesteEnv(path.join(path.dirname(path.dirname(path.resolve(dirInstalat))), '.env'));
  const r = {};
  for (const k of p.chei) {
    if (k.endsWith('*')) { for (const [n, v] of Object.entries(env)) if (n.startsWith(k.slice(0, -1))) r[n] = v; } else if (env[k] !== undefined) r[k] = env[k];
  }
  return r;
}

// ---------- Rularea (procesul ușii) ----------

// Rulează ușa conectorului instalat în `dirInstalat`, până la oprire. `modul`: pentru teste, ușa dată direct.
async function ruleaza(dirInstalat, { env = process.env, modul = null, acum = () => new Date(), ceasViu = VIU_MS, iesire = (cod) => process.exit(cod) } = {}) {
  const p = C.citeste(dirInstalat);
  if (!p.usa) throw new Error(`Conectorul „${p.id}” nu are ușă.`);
  const cai = caiUsa(p.id, env);
  const s0 = stare(p, { env });
  if (s0.merge) throw new Error(`Ușa „${p.id}” merge deja (din ${s0.deCand}).`);
  fs.mkdirSync(cai.dir, { recursive: true });
  try { fs.rmSync(cai.opreste, { force: true }); } catch { /* nimic */ }
  const jeton = crypto.randomBytes(8).toString('hex');
  const st = { pid: process.pid, jeton, pornita: acum().toISOString(), viu: acum().toISOString(), oprita: null, motiv: null, program: PROGRAM, versiune: p.versiune };
  scrieJson(cai.stare, st);
  const jurnal = (eveniment, extra = {}) => { try { fs.appendFileSync(cai.jurnal, `${JSON.stringify({ ts: acum().toISOString(), eveniment, ...extra })}\n`); } catch { /* nimic */ } };
  jurnal('pornita', { versiune: p.versiune });
  const m = modul || require(path.join(path.resolve(dirInstalat), p.usa));
  let u = null;
  let gata = null;
  const opreste = (motiv) => {
    if (gata) return gata;
    gata = (async () => {
      clearInterval(ceasuri.viu); clearInterval(ceasuri.oprire);
      try { if (u && u.opreste) await u.opreste(motiv); } catch (e) { jurnal('eroare-la-oprire', { mesaj: e.message }); }
      scrieJson(cai.stare, { ...st, viu: acum().toISOString(), oprita: acum().toISOString(), motiv });
      try { fs.rmSync(cai.opreste, { force: true }); } catch { /* nimic */ }
      jurnal('oprita', { motiv });
    })();
    return gata;
  };
  const ceasuri = {
    viu: setInterval(() => { if (!gata) scrieJson(cai.stare, { ...st, viu: acum().toISOString() }); }, ceasViu),
    oprire: setInterval(() => { if (fs.existsSync(cai.opreste)) opreste('oprită de om (conector.js usa opreste)').then(() => iesire(0)); }, 500),
  };
  // procesul îl ține viu ușa (conexiunile ei), nu ceasurile acestea
  ceasuri.viu.unref(); ceasuri.oprire.unref();
  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => opreste('semnal').then(() => iesire(0)));
  try {
    u = await m.porneste({ dir: path.resolve(dirInstalat), chei: cheiUsa(dirInstalat), program: PROGRAM, date: cai.dir, jurnal, env });
  } catch (e) {
    await opreste(`n-a pornit: ${e.message}`);
    iesire(1);
    return null;
  }
  return { opreste, stare: () => stare(p, { env }) };
}

// ---------- Pornirea și oprirea, din conector.js ----------

// Pornește ușa într-un proces detașat, ascuns, cu jurnalul lui; așteaptă să-și scrie starea.
async function porneste(dirInstalat, { env = process.env, asteptareMs = 8000 } = {}) {
  const p = C.citeste(dirInstalat);
  const s = stare(p, { env });
  if (s.merge) return { ...s, deja: true };
  const cai = caiUsa(p.id, env);
  fs.mkdirSync(cai.dir, { recursive: true });
  const out = fs.openSync(cai.jurnal, 'a');
  // fără variabilele sesiunii din care a pornit (o ușă nu e a unei sesiuni)
  const mediu = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k)));
  const copil = spawn(process.execPath, [path.join(PROGRAM, 'conector.js'), 'usa', 'ruleaza', path.resolve(dirInstalat)], { detached: true, stdio: ['ignore', out, out], windowsHide: true, env: mediu, cwd: os.homedir() });
  copil.unref();
  fs.closeSync(out);
  const t0 = Date.now();
  while (Date.now() - t0 < asteptareMs) {
    await new Promise((r) => setTimeout(r, 200));
    const x = citesteJson(cai.stare);
    if (x && x.pid === copil.pid) return { ...stare(p, { env }), deja: false };
  }
  return { ...stare(p, { env }), deja: false, nepornita: true };
}

// Oprirea curată: un fișier citit de ușă la jumătate de secundă; după `asteptareMs`, procesul se oprește de tot.
async function opreste(dirInstalat, { env = process.env, asteptareMs = 15000 } = {}) {
  const p = C.citeste(dirInstalat);
  const s = stare(p, { env });
  if (!s.merge) return { ...s, deja: true };
  const cai = caiUsa(p.id, env);
  fs.writeFileSync(cai.opreste, new Date().toISOString());
  const t0 = Date.now();
  while (Date.now() - t0 < asteptareMs) {
    await new Promise((r) => setTimeout(r, 200));
    // oprită de-a binelea: a scris-o ea, sau procesul nu mai e (o citire pe jumătate scrisă nu se socotește)
    const x = citesteJson(cai.stare);
    if (x && (x.oprita || !traieste(s.pid))) return { ...stare(p, { env }), deja: false };
  }
  try {
    if (process.platform === 'win32') require('child_process').spawnSync('taskkill', ['/T', '/F', '/PID', String(s.pid)], { windowsHide: true });
    else process.kill(s.pid, 'SIGKILL');
  } catch { /* deja oprită */ }
  const x = citesteJson(cai.stare) || {};
  scrieJson(cai.stare, { ...x, oprita: new Date().toISOString(), motiv: 'oprită de tot: nu s-a închis singură la timp' });
  return { ...stare(p, { env }), deja: false };
}

// ---------- Repornirea de către ceas (7 dec.) ----------

// Ușa Slack a lui Liviu a murit în noaptea de 4 spre 5 dec., la 0:29, fără nicio urmă în jurnal, și a stat oprită două
// zile, cu mesajele la coadă. De atunci, la fiecare bătaie (frâna, fără model; `adaptoare/claude/frana.js`), ceasul
// repornește o ușă căzută: oprită fără să spună de ce, la un semnal al sistemului sau care n-a pornit. Una oprită de om
// rămâne oprită. Cel mult de 3 ori pe zi (ca reîncercările ceasului, din v1), ca o ușă care cade la pornire să nu fie
// pornită la nesfârșit; după a treia, rămâne oprită și semnul din aplicație o spune.
const REPORNIRI_PE_ZI = 3;
const DE_OM = /^oprită de (om|tot)/;
const ziLocala = (d) => `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())}`;

// Căzută: nu merge, a mers cândva și n-a oprit-o omul.
function cazuta(s) {
  if (s.merge || s.niciodata) return false;
  return !(s.oprita && s.oprita.motiv && DE_OM.test(s.oprita.motiv));
}

// Repornirile de azi ale ușii: { n, la, cazutaLa, motiv } (n = 0 când azi n-a fost niciuna).
function repornirileDeAzi(id, { env = process.env, acum = new Date() } = {}) {
  const x = citesteJson(caiUsa(id, env).reporniri);
  return x && x.zi === ziLocala(acum) ? { n: Number(x.n) || 0, la: x.la || null, cazutaLa: x.cazutaLa || null, motiv: x.motiv || null } : { n: 0, la: null, cazutaLa: null, motiv: null };
}

// Repornește ușile căzute ale omului; întoarce ce a făcut, pe uși: { id, repornita } sau { id, sarita: motivul }.
// `porneste` (pentru teste) primește folderul conectorului; implicit, procesul detașat, fără așteptare (frâna iese pe loc).
function reporneste(personal, { env = process.env, acum = new Date(), porneste: pornesteUsa = null } = {}) {
  const r = [];
  for (const p of cuUsa(personal)) {
    try {
      const s = stare(p, { env, acum: acum.getTime() });
      if (!cazuta(s)) continue;
      const cai = caiUsa(p.id, env);
      const azi = repornirileDeAzi(p.id, { env, acum });
      if (azi.n >= REPORNIRI_PE_ZI) { r.push({ id: p.id, sarita: `repornită deja de ${azi.n} ori azi` }); continue; }
      scrieJson(cai.reporniri, { zi: ziLocala(acum), n: azi.n + 1, la: acum.toISOString(), cazutaLa: s.deCand, motiv: s.oprita ? s.oprita.motiv : null });
      try { fs.appendFileSync(cai.jurnal, `${JSON.stringify({ ts: acum.toISOString(), eveniment: 'repornita-de-ceas', cazutaLa: s.deCand, motiv: s.oprita ? s.oprita.motiv : null })}\n`); } catch { /* nimic */ }
      if (pornesteUsa) pornesteUsa(p.dir);
      else porneste(p.dir, { env, asteptareMs: 0 }).catch(() => { /* se vede la bătaia următoare */ });
      r.push({ id: p.id, repornita: true });
    } catch (e) { r.push({ id: p.id, sarita: e.message }); }
  }
  return r;
}

// ---------- Ce spun omului ----------

const doi = (n) => String(n).padStart(2, '0');
function cand(moment) {
  const d = new Date(moment);
  if (Number.isNaN(d.getTime())) return 'de curând';
  return `${d.getFullYear()}-${doi(d.getMonth() + 1)}-${doi(d.getDate())}, la ${d.getHours()}:${doi(d.getMinutes())}`;
}
const comandaPornire = (id) => `node "${PROGRAM.replace(/\\/g, '/')}/conector.js" usa porneste ${id}`;

// Rândul din `conector.js stare`.
function randStare(s) {
  if (s.merge) return `ușa merge din ${cand(s.deCand)}`;
  if (s.niciodata) return `ușa n-a pornit încă; o pornești cu ${comandaPornire(s.id)}`;
  return `ușa e oprită din ${cand(s.deCand)}${s.oprita && s.oprita.motiv ? ` (${s.oprita.motiv})` : ''}; o pornești cu ${comandaPornire(s.id)}`;
}

// Pentru hook-ul de pornire a sesiunii (S86): ușile instalate și oprite, spuse o singură dată pentru fiecare oprire
// (prima sesiune după ea), pe un rând fiecare, cu de când și cum se pornesc. O eroare aici nu oprește pornirea.
function textOprite(personal, { env = process.env, marcheaza = true } = {}) {
  try {
    const r = [];
    for (const p of cuUsa(personal)) {
      const s = stare(p, { env });
      if (s.merge) continue;
      const cai = caiUsa(p.id, env);
      const spus = citesteJson(cai.spus);
      const semn = s.niciodata ? 'niciodata' : String(s.deCand);
      if (spus && spus.semn === semn) continue;
      r.push(`- ${p.nume}: ${s.niciodata ? 'ușa n-a pornit încă de la instalare' : `ușa e oprită din ${cand(s.deCand)}`}, deci mesajele de acolo așteaptă. O pornești cu \`${comandaPornire(p.id)}\`.`);
      if (marcheaza) { try { scrieJson(cai.spus, { semn, la: new Date().toISOString() }); } catch { /* data viitoare */ } }
    }
    return r.length ? `founderOS: o ușă instalată e oprită (§10). Spune-i omului pe un rând, cu de când și cum o pornește:\n${r.join('\n')}\n` : '';
  } catch { return ''; }
}

module.exports = { dirDate, caiUsa, cuUsa, stare, cheiUsa, ruleaza, porneste, opreste, randStare, textOprite, comandaPornire, cazuta, repornirileDeAzi, reporneste, PREA_VECHI_MS, REPORNIRI_PE_ZI };
