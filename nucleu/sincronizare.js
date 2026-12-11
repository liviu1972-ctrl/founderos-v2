'use strict';
// Sincronizarea de bază a unui loc (§9): se salvează local, se aduc modificările colegilor,
// se trimit ale noastre. Când același fișier s-a schimbat în ambele părți, se păstrează
// ambele variante, una lângă alta; nimic nu se pierde. Singura unire automată e a taskurilor,
// câmp cu câmp, ca în v1 (`unire-sarcini.js`): ele se schimbă des din două părți și au formă fixă.
// Fără internet, salvarea rămâne locală și trimiterea se face la prima ocazie.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { subLacat } = require('./lacat');
const unireTaskuri = require('./unire-taskuri');
const unireAntet = require('./unire-antet');
const { CALE_TASK, ziLocala } = require('./structura');
const { membrul } = require('./om');

// Proiectele, livrabilele și observațiile se unesc câmp cu câmp, ca taskurile (pachetul 22).
const CALE_ANTET = /^(crestere\/proiecte\/[a-z0-9][a-z0-9-]*\/(proiect|livrabile\/[a-z0-9][a-z0-9-]*)|jurnal-operational\/\d{4}\/\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*)\.md$/;

// Apelul Git din v1 (`hooks/lib/git.js`): fără prompturi și editoare, fiindcă hook-urile rulează fără terminal,
// și cu loc pentru fișiere mari; cu 1 MB, cât e implicit, conținutul unui fișier mare în conflict nu se putea citi.
const ENV_GIT = { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_EDITOR: 'true', GIT_SEQUENCE_EDITOR: 'true', GIT_MERGE_AUTOEDIT: 'no' };
// `env`: ce se schimbă față de mediul de mai sus (legarea copiei lasă Git să ceară o dată contul GitHub, în fereastra lui).
function git(loc, args, { timeout = 60000, binar = false, env = {} } = {}) {
  const r = spawnSync('git', ['-C', loc, ...args], { encoding: binar ? 'buffer' : 'utf8', timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...ENV_GIT, ...env } });
  return { cod: r.status == null ? -1 : r.status, out: r.stdout || (binar ? Buffer.alloc(0) : ''), err: `${r.stderr || ''}${r.error ? ` ${r.error.message}` : ''}`.trim() };
}

// Starea repo-ului, din v1 (`stareRepo`): locul are repo-ul lui, nu e nicio operație Git rămasă pe jumătate
// și e pe o ramură. Altfel sincronizarea nu atinge nimic: ar comite marcaje de conflict sau în repo-ul părinte.
function stareRepo(loc) {
  const norm = (p) => { try { return fs.realpathSync.native(p).replace(/\\/g, '/').toLowerCase(); } catch { return path.resolve(p).replace(/\\/g, '/').toLowerCase(); } };
  const top = git(loc, ['rev-parse', '--show-toplevel']);
  if (top.cod !== 0) return { ok: false, motiv: 'locul nu e un repo Git' };
  if (norm(top.out.trim()) !== norm(loc)) return { ok: false, motiv: `repo-ul Git începe în ${top.out.trim()}, nu în rădăcina locului` };
  const gitDir = path.resolve(loc, git(loc, ['rev-parse', '--git-dir']).out.trim());
  const operatii = [['rebase-merge', 'un rebase'], ['rebase-apply', 'un rebase'], ['MERGE_HEAD', 'un merge'], ['CHERRY_PICK_HEAD', 'un cherry-pick'], ['REVERT_HEAD', 'un revert'], ['BISECT_LOG', 'un bisect']];
  const operatie = operatii.find(([f]) => fs.existsSync(path.join(gitDir, f)));
  if (operatie) return { ok: false, motiv: `e ${operatie[1]} în curs în repo-ul locului; termină-l sau anulează-l (de exemplu \`git merge --abort\`)` };
  const ramura = git(loc, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
  if (ramura.cod !== 0) return { ok: false, motiv: 'repo-ul locului nu e pe o ramură (HEAD detașat); revino cu `git switch main`' };
  const st = { ok: true, ramura: ramura.out.trim(), remote: null, ramuraRemote: null };
  const remote = git(loc, ['config', '--get', `branch.${st.ramura}.remote`]).out.trim();
  const merge = git(loc, ['config', '--get', `branch.${st.ramura}.merge`]).out.trim();
  if (remote && merge) { st.remote = remote; st.ramuraRemote = merge.replace(/^refs\/heads\//, ''); }
  return st;
}

// O singură sincronizare odată, pe loc: hook-ul de sfârșit și o sesiune nouă pot porni deodată.
const subBlocare = (loc, fn) => subLacat(path.join(loc, '.git', 'founderos-sync.lock'), fn, { ocupat: () => ({ rezultat: 'ocupat', variante: [] }) });

// Data apariției unui proces (ceasul în cloud, §8a punctul 12): un `proces.md` care intră acum prima dată în Git (nou,
// încă neurmărit sau doar adăugat), fără `creat_la`, îl primește înainte de commit, oricine l-ar fi făcut (o sesiune,
// o instalare, un pachet). Ceasul nu mai depinde de istoricul Git, care într-o clonă scurtă (cloudul) e tăiat: acolo un
// proces scadent a fost sărit (proba din 9 dec.). `cai`: doar procesele de sub aceste căi. Întoarce căile atinse.
const PROCES_NOU = /^operational\/procese\/[a-z0-9][a-z0-9-]*\/proces\.md$/;
function noteazaProceseleNoi(loc, { cai = null, acum = new Date() } = {}) {
  const atinse = [];
  try {
    const r = git(loc, ['status', '--porcelain=v1', '-z', '-uall', '--', 'operational/procese']);
    if (r.cod !== 0) return atinse;
    for (const p of r.out.split('\0')) {
      if (p.length < 4 || !(p.startsWith('??') || p[0] === 'A')) continue;
      const rel = p.slice(3);
      if (!PROCES_NOU.test(rel)) continue;
      if (cai && !cai.some((c) => { const x = String(c).replace(/\\/g, '/').replace(/\/$/, ''); return rel === x || rel.startsWith(`${x}/`) || x === '.'; })) continue;
      const abs = path.join(loc, rel);
      const text = fs.readFileSync(abs, 'utf8');
      const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
      if (!m || /^creat_la:/m.test(m[1])) continue;
      fs.writeFileSync(abs, require('./pachet-rol').puneCheie(text, 'creat_la', acum.toISOString()));
      atinse.push(rel);
    }
  } catch { /* data apariției lipsă: ceasul o ia din istoric, ca înainte */ }
  return atinse;
}

// `fara`: căile (fișiere sau foldere, relative la loc) lăsate nesalvate: la o discuție de la distanță, conversația, pe
// care o salvează apelantul o dată pe fir (§10, „Salvările unui fir se strâng”).
function salveaza(loc, mesaj, { fara = [] } = {}) {
  noteazaProceseleNoi(loc);
  git(loc, ['add', '-A', '--', '.', ...fara.map((c) => `:(exclude)${c}`)]);
  if (git(loc, ['diff', '--cached', '--quiet']).cod === 0) return false;
  const r = git(loc, ['commit', '-q', '-m', mesaj]);
  if (r.cod !== 0) throw new Error(`Commitul n-a mers: ${r.err}`);
  return true;
}

// ---------- Salvarea doar a fișierelor unei scrieri (pachetul 17) ----------
// O operație a contractului sau o instalare comite doar ce a scris ea, nu tot locul: altfel lua cu ea și lucrul
// nesalvat al altei sesiuni (proba 14, Zefir și Atelierul Nord). Ce a scris se află comparând fișierele nesalvate
// dinainte cu cele de după: unul nou sau unul al cărui conținut s-a schimbat.

// Fișierele nesalvate ale locului: cale → amprenta conținutului (sau „șters”).
function nesalvate(loc) {
  const r = git(loc, ['status', '--porcelain=v1', '-z', '-uall']);
  const m = new Map();
  if (r.cod !== 0) return m;
  const parti = r.out.split('\0');
  for (let i = 0; i < parti.length; i++) {
    const p = parti[i];
    if (p.length < 4) continue;
    const cale = p.slice(3);
    if (p[0] === 'R' || p[0] === 'C') i++; // urmează numele vechi
    const abs = path.join(loc, cale);
    let amp = 'șters';
    try { amp = require('crypto').createHash('sha1').update(fs.readFileSync(abs)).digest('hex'); } catch { /* șters */ }
    m.set(cale, amp);
  }
  return m;
}

// Căile care s-au schimbat între două citiri `nesalvate`.
const scrisDe = (inainte, dupa) => [...dupa].filter(([c, a]) => inainte.get(c) !== a).map(([c]) => c);

// Comite doar căile date (fișiere sau foldere), cu mesajul dat. Nimic de comis: false.
// `autor` („Nume <adresă>”, diagrama, partea a doua): omul care a hotărât schimbarea, când nu e cel din Git-ul locului.
function salveazaCai(loc, mesaj, cai, { autor = null } = {}) {
  const lista = [...new Set(cai)].filter(Boolean);
  if (!lista.length || !fs.existsSync(path.join(loc, '.git'))) return false;
  noteazaProceseleNoi(loc, { cai: lista });
  git(loc, ['add', '-A', '--', ...lista]);
  if (git(loc, ['diff', '--cached', '--quiet', '--', ...lista]).cod === 0) return false;
  const r = git(loc, ['commit', '-q', '-m', mesaj, ...(autor ? [`--author=${autor}`] : []), '--', ...lista]);
  if (r.cod !== 0) throw new Error(`Commitul n-a mers: ${r.err}`);
  trimiteInCloud(loc);
  return true;
}

// În cloud, și doar acolo (11 dec., §8 „Discuția omului în cloud”): commitul unei operații pleacă pe loc pe GitHub, ca
// un răspuns care doar a făcut operații ale contractului să treacă verificarea platformei fără niciun mesaj. O trimitere
// ușoară, fără aducere și fără unire, cu limită scurtă; refuzată sau căzută, nu e eroare: o face sincronizarea de la
// sfârșitul răspunsului. Nu sub sincronizare (lacătul ei e pe disc, în acest proces sau în altul): acolo trimite ea, după
// unire. Cloudul îl spune `ceas.js`, cerut târziu: el cere sincronizarea, deci altfel ar fi un cerc.
function trimiteInCloud(loc, env = process.env) {
  try {
    if (!require('./ceas').inCloud(env)) return false;
    if (fs.existsSync(path.join(loc, '.git', 'founderos-sync.lock'))) return false;
    return git(loc, ['push', '-q', 'origin', 'HEAD'], { timeout: 15000 }).cod === 0;
  } catch { return false; }
}

// Calea variantei păstrate lângă fișier: `nota.md` → `nota.varianta-liviu-2026-11-10.md`.
function caleVarianta(cale, om, zi) {
  const ext = path.posix.extname(cale);
  return `${cale.slice(0, cale.length - ext.length)}.varianta-${om}-${zi}${ext}`;
}

// O variantă mai veche, încă neîmpăcată, nu se suprascrie (din v1): a doua din aceeași zi primește `-2`, apoi `-3`.
function caleLibera(loc, cale) {
  if (!fs.existsSync(path.join(loc, cale))) return cale;
  const ext = path.posix.extname(cale);
  for (let n = 2; ; n++) {
    const c = `${cale.slice(0, cale.length - ext.length)}-${n}${ext}`;
    if (!fs.existsSync(path.join(loc, c))) return c;
  }
}

// Fișierele făcute de program la pornirea sesiunii, din fișe, șabloane și procesele locului (harta organizației, din
// rădăcină), cuprinsul cunoașterii locului, făcut de somn, și starea locului (memoria organizației §10): nu le scrie
// nimeni de mână, deci la conflict rămâne varianta de aici, fără variantă alături și fără task de împăcare. Starea se
// reface apoi din ce s-a unit (`refaStareaDupaUnire`).
const GENERAT = /^(CLAUDE\.md|harta\.md|roluri\/harta\.md|cunoastere\/cuprins\.md|memorie\/stare\.md|\.claude\/settings\.json|\.claude\/founderos\.js|\.claude\/agents\/[^/]+\.md)$/;
const STARE = 'memorie/stare.md';

// După o unire cu două părți care aveau stări diferite (doi oameni în aceeași zi), starea unită, fie din conflict, fie
// unită pe rânduri de Git, nu e a nimănui: programul o reface din taskurile, cazurile și notele unite și o salvează.
function refaStareaDupaUnire(loc, inainte) {
  const dupa = git(loc, ['rev-parse', 'HEAD']).out.trim();
  if (!dupa || dupa === inainte || git(loc, ['rev-parse', '-q', '--verify', 'HEAD^2']).cod !== 0) return false;
  if (git(loc, ['diff', '--quiet', 'HEAD^1', 'HEAD^2', '--', STARE]).cod === 0) return false;
  let r;
  try { r = require('./stare').refa(loc); } catch { return false; }
  return salveazaCai(loc, 'Starea locului, refăcută după unire', [STARE, r && r.pastrata]);
}

// Unește @{u} în ramura curentă. La conflict, fișierul rămâne cu varianta de pe GitHub,
// iar varianta de aici se pune alături; un task se unește câmp cu câmp, fără variantă.
// Întoarce { variante, unite }: variantele create și taskurile unite ({ cale, id, titlu, suprapuneri }).
function uneste(loc, om) {
  const inainte = git(loc, ['rev-parse', 'HEAD']).out.trim();
  const m = git(loc, ['merge', '--no-edit', '-q', '@{u}']);
  if (m.cod === 0) { refaStareaDupaUnire(loc, inainte); return { variante: [], unite: [] }; }
  // Ce variante are fiecare fișier în conflict (2 = de aici, 3 = de pe GitHub). Numele se citesc cu `-z`, ca în v1:
  // altfel o cale cu diacritice vine între ghilimele și nu mai e găsită.
  const etape = new Map();
  for (const rand of git(loc, ['ls-files', '-u', '-z']).out.split('\0').filter(Boolean)) {
    const x = /^\d+ [0-9a-f]+ (\d)\t([\s\S]+)$/.exec(rand);
    if (x) etape.set(x[2], (etape.get(x[2]) || new Set()).add(Number(x[1])));
  }
  const renunta = (de) => { git(loc, ['merge', '--abort']); throw new Error(`Unirea n-a mers: ${de}`); };
  if (!etape.size) renunta(m.err);
  // Întâi se citesc toate variantele; dacă una care există nu se poate citi, unirea se anulează și nu se pierde nimic.
  const citite = [...etape].map(([cale, e]) => {
    const ia = (n) => { if (!e.has(n)) return null; const r = git(loc, ['show', `:${n}:${cale}`], { binar: true }); if (r.cod !== 0) renunta(`nu pot citi „${cale}” din unire (${r.err.slice(0, 200)})`); return r.out; };
    return { cale, baza: ia(1), aici: ia(2), acolo: ia(3) };
  });
  const zi = ziLocala();
  const variante = [];
  const unite = [];
  const refs = { a: git(loc, ['rev-parse', 'HEAD']).out.trim(), g: git(loc, ['rev-parse', 'MERGE_HEAD']).out.trim() };
  // Cine a scris fiecare parte: omul de aici și autorul ultimului commit de pe GitHub care a atins fișierul, găsit în
  // `membri.yaml` (pentru rândul celui înlocuit, pachetul 22).
  const autorAcolo = (cale) => { const n = git(loc, ['log', '-1', '--format=%an', 'MERGE_HEAD', '--', cale]).out.trim(); const x = n ? membrul(loc, n) : null; return x ? String(x.id) : null; };
  const numeAici = (membrul(loc, om) || {}).nume || om;
  for (const { cale, baza, aici, acolo } of citite) {
    const abs = path.join(loc, cale);
    if (GENERAT.test(cale) && aici) { fs.writeFileSync(abs, aici); git(loc, ['add', '-A', '--', cale]); continue; }
    if (CALE_TASK.test(cale) && baza && aici && acolo) {
      const g = autorAcolo(cale);
      const u = unireTaskuri.uneste({ baza: baza.toString('utf8'), a: aici.toString('utf8'), g: acolo.toString('utf8'), cale, cine: { a: numeAici, g: g ? (membrul(loc, g) || {}).nume || g : null }, oameni: { a: om, g }, refs });
      if (u) { fs.writeFileSync(abs, u.text); git(loc, ['add', '-A', '--', cale]); unite.push({ cale, id: u.id, titlu: u.titlu, suprapuneri: u.suprapuneri }); continue; }
    }
    if (CALE_ANTET.test(cale) && baza && aici && acolo) {
      const u = unireAntet.uneste({ baza: baza.toString('utf8'), a: aici.toString('utf8'), g: acolo.toString('utf8'), oameni: { a: om, g: autorAcolo(cale) } });
      if (u) { fs.writeFileSync(abs, u.text); git(loc, ['add', '-A', '--', cale]); unite.push({ cale, id: null, titlu: u.titlu || cale, suprapuneri: u.suprapuneri }); continue; }
    }
    if (acolo) fs.writeFileSync(abs, acolo); else fs.rmSync(abs, { force: true });
    if (aici) {
      const v = acolo ? caleLibera(loc, caleVarianta(cale, om, zi)) : cale; // șters acolo, schimbat aici: rămâne al nostru
      fs.writeFileSync(path.join(loc, v), aici);
      if (v !== cale) variante.push({ cale, varianta: v });
    }
    git(loc, ['add', '-A', '--', cale]);
  }
  // doar variantele scrise acum; lucrul nesalvat al altor sesiuni nu intră în commitul unirii (pachetul 17)
  for (const v of variante) git(loc, ['add', '-A', '--', v.varianta]);
  const c = git(loc, ['commit', '-q', '--no-edit']);
  if (c.cod !== 0) throw new Error(`Commitul unirii n-a mers: ${c.err}`);
  refaStareaDupaUnire(loc, inainte);
  return { variante, unite };
}

// { rezultat: 'local' | 'offline' | 'la-zi' | 'sincronizat' | 'ocupat' | 'oprit', variante: [...], motiv?, adus? }
// „oprit”: repo-ul nu e într-o stare în care se poate salva (vezi `stareRepo`); nu se atinge nimic, iar motivul se spune omului.
// `cuSalvare: false` (serverul interfeței): doar aduce și trimite ce e deja comis; lucrul nesalvat al altor sesiuni
// rămâne al lor.
// `fara` (discuția de la distanță): căile care nu se salvează acum; `doarCuMunca`: fără nimic nou de trimis (un răspuns
// care doar a vorbit), nu se aduce și nu se trimite nimic: { rezultat: 'nimic' }.
function sincronizeaza(loc, { om = 'necunoscut', mesaj = 'Salvare founderOS', timeoutRetea = 30000, cuSalvare = true, fara = [], doarCuMunca = false } = {}) {
  if (!fs.existsSync(path.join(loc, '.git'))) return { rezultat: 'oprit', motiv: 'locul nu e un repo Git', variante: [] };
  return subBlocare(loc, () => {
    const st = stareRepo(loc);
    if (!st.ok) return { rezultat: 'oprit', motiv: st.motiv, variante: [] };
    const salvat = cuSalvare ? salveaza(loc, mesaj, { fara }) : false;
    if (git(loc, ['rev-parse', '--abbrev-ref', '@{u}']).cod !== 0) return { rezultat: salvat || !doarCuMunca ? 'local' : 'nimic', variante: [] };
    if (doarCuMunca && !salvat && Number(git(loc, ['rev-list', '--count', '@{u}..HEAD']).out.trim() || 0) === 0) return { rezultat: 'nimic', variante: [] };
    if (git(loc, ['fetch', '-q'], { timeout: timeoutRetea }).cod !== 0) return { rezultat: 'offline', variante: [] };
    let adus = Number(git(loc, ['rev-list', '--count', 'HEAD..@{u}']).out.trim() || 0);
    // Cu căi lăsate nesalvate, Git refuză unirea dacă un coleg a schimbat chiar acele fișiere: atunci se salvează tot
    // (conversația pleacă mai devreme, nu se pierde nimic) și se unește din nou.
    let uniri;
    try { uniri = uneste(loc, om); } catch (e) {
      if (!fara.length) throw e;
      salveaza(loc, mesaj);
      uniri = uneste(loc, om);
    }
    const { variante, unite } = uniri;
    const cuUnite = (r) => (unite.length ? { ...r, unite } : r); // `unite` apare doar când s-au unit taskuri
    const inainte = Number(git(loc, ['rev-list', '--count', '@{u}..HEAD']).out.trim() || 0);
    // trimiterea numește ramura urmărită, ca în v1: un `git push` simplu depinde de setările calculatorului
    const tinta = st.remote && st.ramuraRemote ? [st.remote, `HEAD:${st.ramuraRemote}`] : [];
    // Tagurile adnotate (versiunile publicate ale pachetelor) pleacă odată cu commiturile lor; într-un loc cu taguri,
    // și fără commituri noi, ca un tag pus pe un commit deja trimis să nu rămână doar aici (09).
    const cuTaguri = git(loc, ['tag', '-l']).out.trim() !== '';
    const trimite = () => git(loc, ['push', '-q', ...(cuTaguri ? ['--follow-tags'] : []), ...tinta], { timeout: timeoutRetea * 2 }).cod === 0;
    // Doi oameni care salvează în același minut: trimiterea celui de-al doilea e refuzată, fiindcă GitHub are deja
    // commitul primului. Se aduce și se unește din nou, de cel mult trei ori, în loc de „GitHub nu răspunde” (proba 11).
    if (inainte > 0 || cuTaguri) {
      let trimis = trimite();
      for (let i = 0; !trimis && i < 3; i++) {
        if (git(loc, ['fetch', '-q'], { timeout: timeoutRetea }).cod !== 0) break;
        const nou = Number(git(loc, ['rev-list', '--count', 'HEAD..@{u}']).out.trim() || 0);
        if (!nou) break;
        adus += nou;
        const r = uneste(loc, om);
        variante.push(...r.variante); unite.push(...r.unite);
        trimis = trimite();
      }
      if (!trimis) return cuUnite({ rezultat: 'offline', variante });
    }
    // `adus`: câte commituri au venit din depozit (munca colegilor); pornirea sesiunii reface hărțile după ele
    return cuUnite({ rezultat: inainte > 0 || adus > 0 ? 'sincronizat' : 'la-zi', variante, ...(adus > 0 ? { adus } : {}) });
  });
}

module.exports = { sincronizeaza, salveaza, salveazaCai, trimiteInCloud, nesalvate, scrisDe, git, stareRepo, noteazaProceseleNoi };
