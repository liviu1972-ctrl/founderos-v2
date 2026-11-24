'use strict';
// Verificarea unui nivel de implementare (§22, „Un nivel gata de dat unui client”): programul se uită singur ce e
// făcut și ce lipsește din nivel și arată pașii rămași, fiecare cu „ce faci acum”. Aceeași funcție o folosesc
// `instaleaza.js stare`, placa „Instalarea” din aplicație (§13) și asistentul, care îl conduce pe om prin pași.
// Verificarea doar arată: nu oprește nimic și nu ascunde nimic (nu e frână, §11).
//
// De unde știe: de pe disc, când urma e acolo (Node, Git, locul personal, ceasul, rulările, fișa asistentului,
// procesele alese); de la asistent, când urma e doar în contul omului (conectorii): asistentul încearcă o citire și
// scrie rezultatul cu `instaleaza.js noteaza`, în `memorie/instalare.yaml` al locului personal.
//
// Forma (contractul 1.8, `instalare`): { nivel, complet, pasi: [{ id, titlu, stare, cum, optional, urma }] }, cu
// `stare` `facut` | `de_facut`. Un nivel e o listă de pași în `NIVELURI`; nivelul 2 își va adăuga lista lui acolo.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseaza, frontmatter } = require('./yaml');
const { cale, radacina, dateLoc, membri, ziLocala } = require('./structura');
const ceas = require('./ceas');
const model = require('./model');
const conectori = require('./conectori');

const NODE_MINIM = 22;
const ASISTENT = 'personal-asistent';
const LUNI = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];
const PROGRAM = path.resolve(__dirname, '..');

// „2026-11-19” → „19 nov.”
function dataScurta(zi) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(zi || ''));
  return m ? `${Number(m[3])} ${LUNI[Number(m[2]) - 1]}` : String(zi || '');
}

// ---------- Ce e pe calculator ----------

// Node, Git și identitatea Git globală, cu mediul dat (în teste, un `GIT_CONFIG_GLOBAL` de probă).
function programul({ env = process.env, versiuneNode = process.versions.node } = {}) {
  const git = (...args) => {
    const r = spawnSync('git', args, { encoding: 'utf8', env, windowsHide: true, timeout: 15000 });
    return r.error || r.status !== 0 ? null : String(r.stdout).trim();
  };
  const versiuneGit = git('--version');
  // Claude Code, comanda cu care ceasul și aplicația pornesc agenții (aceleași locuri ca `gasesteClaude` din ceas.js,
  // apoi PATH). Aplicația Claude singură nu o aduce neapărat: fără ea, nimic nu rulează singur.
  const acasa = env.USERPROFILE || env.HOME || os.homedir();
  const locuri = [env.FOUNDEROS_CLAUDE, path.join(acasa, '.local', 'bin', 'claude.exe'), path.join(acasa, '.local', 'bin', 'claude'),
    path.join(env.APPDATA || '', 'npm', 'claude.cmd')].filter(Boolean);
  let claude = locuri.find((x) => fs.existsSync(x)) || null;
  if (!claude) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['claude'], { encoding: 'utf8', env, windowsHide: true, timeout: 15000 });
    if (!r.error && r.status === 0) claude = String(r.stdout).split(/\r?\n/)[0].trim() || null;
  }
  return {
    claude,
    node: versiuneNode, nodeBun: Number(String(versiuneNode).split('.')[0]) >= NODE_MINIM,
    git: versiuneGit ? versiuneGit.replace(/^git version\s*/, '') : null,
    nume: versiuneGit ? git('config', '--global', '--get', 'user.name') : null,
    email: versiuneGit ? git('config', '--global', '--get', 'user.email') : null,
  };
}

// ---------- Ce a notat asistentul ----------

// `memorie/instalare.yaml`: un rând pe pas, `<pas>: { merge, la, de, text }`.
function note(personal) {
  try { return parseaza(fs.readFileSync(path.join(personal, cale.instalare()), 'utf8')) || {}; } catch { return {}; }
}

function fisaAsistentului(personal) {
  try { return frontmatter(fs.readFileSync(path.join(personal, cale.fisa(ASISTENT)), 'utf8')).date || {}; } catch { return null; }
}

// ---------- Urmele de pe disc ----------

// O sesiune pornită în loc: transcrierea ei la platformă (`~/.claude/projects/<loc>/`) sau copia făcută de hook-ul de
// pornire în arhiva rădăcinii (`arhiva/personal/conversatii/`), ori evidența captărilor din `.git`.
function sesiunePornita(personal) {
  const jsonl = (d) => { try { return fs.readdirSync(d).some((f) => f.endsWith('.jsonl')); } catch { return false; } };
  const acasa = process.env.FOUNDEROS_CLAUDE_HOME || path.join(os.homedir(), '.claude');
  return jsonl(path.join(acasa, 'projects', ceas.codProiect(personal)))
    || jsonl(path.join(radacina(personal), 'arhiva', path.basename(personal), 'conversatii'))
    || fs.existsSync(path.join(personal, '.git', 'founderos-captate.json'));
}

// Bătăile ceasului programat: frâna (hook-ul) notează în `.git/founderos-batai.ndjson` fiecare mesaj al programării.
function primaBataie(personal) {
  try {
    for (const l of fs.readFileSync(path.join(personal, '.git', 'founderos-batai.ndjson'), 'utf8').split('\n')) {
      try { const o = JSON.parse(l); if (o && o.origine === 'frana') return String(o.ts || ''); } catch { /* rând stricat */ }
    }
  } catch { /* nicio bătaie */ }
  return null;
}

// Onboardingul e început când fișa nu mai spune „de-facut” sau profilul are semnele lui (îndrumările asistentului):
// o bifă în minim, o adnotare cu dată sau cu sursă („(confirmat, 2026-11-19)”, „(dedus; sursa: …)” cu sursa
// scrisă) sau o repriză încheiată. Explicațiile din formulare („(dedus; sursa: …)”) nu se numără.
const SEMNE_ONBOARDING = /- \[x\]|\((confirmat|spus de om|respins|corectat|făcut), \d{4}-\d{2}-\d{2}[;)]|\(dedus; sursa: [^…)]+\)|\*\*Repriza \d+: gata/i;
function onboardingInceput(personal, fisa) {
  if (fisa && fisa.onboarding && fisa.onboarding !== 'de-facut') return true;
  const dir = path.join(personal, cale.profil());
  try {
    // exemplele formelor din șabloane stau între `<!-- -->`: nu sunt semne
    return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).some((f) => SEMNE_ONBOARDING.test(fs.readFileSync(path.join(dir, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '')));
  } catch { return false; }
}

// Ce face asistentul singur (§8): procesele locului personal cu declanșator automat, în afara celor despre founderOS.
function proceseleAsistentului(personal) {
  try { return model.procese(personal).filter((p) => ['timp', 'email'].includes(p.declansator.fel) && p.grup !== 'founderos' && p.stare !== 'pauza'); } catch { return []; }
}

// Prima rulare reușită a unuia dintre ele: rezultatul ei e pe placa asistentului.
function primulRezultat(personal, ids) {
  const r = ceas.randuri(personal).find((x) => ids.includes(x.id) && ['reusita', 'recuperata'].includes(x.rezultat));
  return r ? r.inceput : null;
}

// Conectorul WhatsApp e pe acest calculator: un pachet cunoscut cu acțiunea `citeste-whatsapp` (§10).
const areWhatsapp = (personal) => conectori.toate(personal).some((p) => Object.hasOwn(p.actiuni, 'citeste-whatsapp'));

// ---------- Copia memoriei (hotărârea lui Liviu, 24 nov.) ----------
// Locul personal e un depozit Git; fără o copie la distanță, memoria omului (profilul, caietul, conversațiile) stă doar
// pe acest calculator. Pasul e făcut când locul are depozit la distanță (aceeași verificare ca pornirea sesiunii,
// `memoria-agentului.copia`) și ultimul lui commit a ajuns acolo, după ce știe Git-ul locului de la ultima trimitere
// (fără rețea: verificarea doar citește).

// Adresa fără cont și parolă, dacă le are (`https://cont:cheie@github.com/...`): așa se arată omului.
const faraParola = (a) => String(a || '').replace(/^([a-z+]+:\/\/)[^@/]+@/i, '$1');

// { copie: true | false | null, neurcate, adresa }: `copie` ca la `memoria-agentului.copia`; `neurcate`, commiturile
// locului care n-au ajuns la depozit.
function copiaMemoriei(personal) {
  const copie = require('./memoria-agentului').copia(personal);
  if (!copie) return { copie, neurcate: null, adresa: null };
  const S = require('./sincronizare');
  const st = S.stareRepo(personal);
  const n = S.git(personal, ['rev-list', '--count', '@{u}..HEAD']);
  const url = st.ok && st.remote ? S.git(personal, ['remote', 'get-url', st.remote]) : null;
  return { copie, neurcate: n.cod === 0 ? Number(n.out.trim()) : null, adresa: url && url.cod === 0 ? faraParola(url.out.trim()) : null };
}

// Adresele pe care le leagă `instaleaza.js copie`: GitHub (sau alt server) prin https ori ssh, și un depozit local
// (`file://`, la probe). Nimic care să înceapă cu „-” (ar fi o opțiune a lui Git).
const ADRESA = /^(https:\/\/[^\s"'<>]+|ssh:\/\/[^\s"'<>]+|git@[\w.-]+:[^\s"'<>]+|file:\/\/[^\s"'<>]+)$/i;
// Git poate cere contul GitHub o dată, în fereastra lui (Git Credential Manager); în terminal nu întreabă nimic.
const CU_CONT = { GCM_INTERACTIVE: 'auto' };

// Leagă locul personal de un depozit gol de la `adresa` și urcă memoria, cu urmărirea ramurii (ca `git remote add
// origin <adresa>` și `git push -u origin main`). Rulată din nou, doar urcă ce a rămas. Se oprește, fără să atingă
// nimic, când locul e legat de alt depozit sau când depozitul are commituri care nu sunt ale locului (un README făcut
// la creare). Întoarce { adresa, ramura, nou, urcate }.
function leagaCopia(personal, adresa, { timeout = 180000 } = {}) {
  const S = require('./sincronizare');
  const a = String(adresa || '').trim();
  if (!ADRESA.test(a)) throw new Error(`„${a}” nu arată a adresă de depozit. Pe github.com, la depozitul nou, butonul „Code” dă adresa, de forma https://github.com/<cont>/founderos-personal.git.`);
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Nu există locul personal: ${personal}`);
  if (dateLoc(personal).fel !== 'personal') throw new Error('Copia memoriei se leagă de aici doar pentru locul personal.');
  return require('./lacat').subLacat(path.join(personal, '.git', 'founderos-sync.lock'), () => {
    const st = S.stareRepo(personal);
    if (!st.ok) throw new Error(`Nu pot lega locul: ${st.motiv}.`);
    const remote = st.remote || 'origin';
    const g = (args, opt = {}) => S.git(personal, args, opt);
    const are = g(['remote', 'get-url', remote]);
    const acum = are.cod === 0 ? are.out.trim() : null;
    if (acum && acum !== a) throw new Error(`Locul personal e legat deja de alt depozit (${faraParola(acum)}). Nu-l leg și de ${faraParola(a)}: ar fi două copii care nu se știu una pe alta. Dacă cel vechi nu mai e bun, îl scoate cineva care știe Git (git remote remove ${remote}), apoi se rulează din nou.`);
    const ls = g(['ls-remote', '--heads', a], { timeout, env: CU_CONT });
    if (ls.cod !== 0) throw new Error(`Nu ajung la depozitul de la ${faraParola(a)}: ${ls.err.split('\n')[0] || 'Git n-a spus de ce'}. Verifici adresa, că depozitul există și că ești logat(ă) pe github.com.`);
    // Fiecare ramură a depozitului trebuie să fie din istoria locului: altfel are munca altcuiva (sau un README).
    const capete = ls.out.split('\n').map((l) => l.trim().split(/\s+/)).filter((x) => x.length === 2);
    const straine = capete.filter(([sha]) => g(['merge-base', '--is-ancestor', sha, 'HEAD']).cod !== 0);
    if (straine.length) throw new Error(`Depozitul de la ${faraParola(a)} nu e gol: are commituri care nu sunt ale acestui loc (de pildă un README făcut la creare). Nu urc peste ele. Faci pe github.com un depozit nou, privat și gol (fără README), și dai adresa lui.`);
    const acolo = capete.find(([, ref]) => ref === `refs/heads/${st.ramura}`);
    const urcate = Number(g(['rev-list', '--count', acolo ? `${acolo[0]}..HEAD` : 'HEAD']).out.trim() || 0);
    if (!acum) {
      const r = g(['remote', 'add', remote, a]);
      if (r.cod !== 0) throw new Error(`Legarea n-a mers: ${r.err}`);
    }
    const p = g(['push', '-q', '-u', remote, st.ramura], { timeout, env: CU_CONT });
    if (p.cod !== 0) throw new Error(`Locul e legat de ${faraParola(a)}, dar urcarea n-a mers: ${p.err.split('\n')[0]}. Se încearcă din nou cu aceeași comandă; nu strică nimic.`);
    const c = copiaMemoriei(personal);
    if (!c.copie || c.neurcate !== 0) throw new Error(`Urcarea a mers, dar Git-ul locului nu vede încă ramura urmărită (${st.ramura}). Se rulează din nou aceeași comandă.`);
    return { adresa: faraParola(a), ramura: st.ramura, nou: !acum, urcate };
  }, { ocupat: () => { throw new Error('Locul se sincronizează chiar acum; încerci din nou peste un minut.'); } });
}

// ---------- Contextul și pașii ----------

function context(personal, { env = process.env, program = PROGRAM, sistem = null } = {}) {
  const fisa = fisaAsistentului(personal);
  const d = dateLoc(personal);
  const personaj = fisa && fisa.personaj ? String(fisa.personaj) : 'asistentul';
  const win = (p) => p.replace(/\//g, '\\');
  return {
    personal, program, env, fisa, personaj, loc: d, om: membri(personal)[0] || d.admin_agenti || null,
    sistem: sistem || programul({ env }), note: note(personal),
    cmd: (rest) => `node "${win(path.join(program, rest.split(' ')[0]))}"${rest.includes(' ') ? ` ${rest.slice(rest.indexOf(' ') + 1)}` : ''}`,
    caleLoc: win(personal),
  };
}

// Un pas de la asistent: făcut când asistentul a notat că merge; altfel „cum” spune ce s-a văzut ultima oară.
function dinNote(id, cerere) {
  return (c) => {
    const n = c.note[id];
    const de = n && n.de ? n.de : c.personaj;
    if (n && n.merge === true) return { facut: true, urma: `verificat de ${de}, ${dataScurta(n.la)}` };
    const vazut = n && n.merge === false ? ` Ultima încercare, ${dataScurta(n.la)}: ${n.text || 'nu a mers'}.` : '';
    return { facut: false, urma: n ? `încercat de ${de}, ${dataScurta(n.la)}` : 'de la asistent', cum: `${cerere(c)}${vazut}` };
  };
}

const spune = (c, text) => `În aplicația Claude, în locul personal (${c.caleLoc}), scrii: „${c.personaj}, ${text}”.`;

const NIVEL_1 = [
  {
    id: 'program', titlu: 'Programul e pe calculator: Node 22 sau mai nou, Git, comanda Claude Code, identitatea Git', urma: 'disc',
    verifica: (c) => {
      const s = c.sistem;
      const lipsa = [];
      if (!s.nodeBun) lipsa.push(`Node ${NODE_MINIM} sau mai nou (acum ${s.node}): îl instalezi de la nodejs.org, varianta LTS`);
      if (!s.git) lipsa.push('Git: îl instalezi de la git-scm.com, cu opțiunile implicite');
      // `claude` lipsește din `sistem` doar când l-a dat un apelant mai vechi; nul înseamnă „căutat și negăsit”
      if (s.claude === null) lipsa.push('comanda Claude Code, cu care pornesc agenții: o instalezi în PowerShell cu „irm https://claude.ai/install.ps1 | iex”, apoi închizi și redeschizi PowerShell');
      if (s.git && (!s.nume || !s.email)) lipsa.push(`identitatea Git: o pune comanda de instalare (${c.cmd('instaleaza.js')} --nume "<Numele>" --email <adresa> --asistent "<Personaj>")`);
      return lipsa.length ? { facut: false, urma: 'pe disc', cum: `Lipsește ${lipsa.join('; ')}.` } : { facut: true, urma: `pe disc: Node ${s.node}, Git ${s.git}, ${s.nume}` };
    },
  },
  {
    id: 'loc-personal', titlu: 'Locul personal, cu asistentul numit', urma: 'disc',
    verifica: (c) => (c.loc.fel === 'personal' && c.fisa
      ? { facut: true, urma: `pe disc: ${c.caleLoc}, cu ${c.personaj}` }
      : { facut: false, urma: 'pe disc', cum: `Rulezi în PowerShell: ${c.cmd('instaleaza.js')} --nume "<Numele>" --email <adresa> --asistent "<Personaj>". Face locul personal în ${c.caleLoc}.` }),
  },
  {
    id: 'ceas-pus', titlu: 'Ceasul, pus pe acest calculator', urma: 'disc',
    verifica: (c) => {
      const ales = String(c.loc.calculator_ceas || '');
      const aici = ceas.calculatorul(c.env);
      if (ales && ales === aici) return { facut: true, urma: `pe disc: ${aici}` };
      const unde = ales ? `Ceasul e pus pe „${ales}”, nu pe acest calculator („${aici}”). Dacă vrei să bată aici, rulezi` : 'Rulezi';
      return { facut: false, urma: 'pe disc', cum: `${unde} în PowerShell: ${c.cmd('ceas.js')} ceas --aici --loc "${c.caleLoc}".` };
    },
  },
  {
    id: 'loc-deschis', titlu: 'Locul personal deschis în aplicația Claude', urma: 'disc',
    verifica: (c) => (sesiunePornita(c.personal)
      ? { facut: true, urma: 'pe disc: o sesiune pornită în loc' }
      : { facut: false, urma: 'prima sesiune pornită în loc', cum: `Deschizi aplicația Claude, fila Code, și faci un „environment” nou cu folderul ${c.caleLoc} (chiar el, nu folderul de deasupra), în modul „Auto”. Acolo scrii: „${c.personaj}, hai să facem onboardingul”. De aici te conduce ${c.personaj}.` }),
  },
  { id: 'email', titlu: 'Emailul legat', urma: 'asistent', verifica: dinNote('email', (c) => `${spune(c, 'hai să legăm emailul')} ${c.personaj} îți spune ce apeși în aplicația Claude și încearcă să citească un email.`) },
  { id: 'calendar', titlu: 'Calendarul legat', urma: 'asistent', verifica: dinNote('calendar', (c) => `${spune(c, 'hai să legăm calendarul')} ${c.personaj} îți spune ce apeși și citește agenda de azi.`) },
  { id: 'drive', titlu: 'Drive-ul legat', optional: true, urma: 'asistent', verifica: dinNote('drive', (c) => `Dacă vrei: ${spune(c, 'hai să legăm Drive-ul').replace(/^În/, 'în')} ${c.personaj} încearcă apoi să citească un fișier.`) },
  {
    id: 'whatsapp', titlu: 'WhatsApp legat', optional: true, urma: 'asistent',
    verifica: dinNote('whatsapp', (c) => `Dacă vrei; fără el, procesul de seară nu se poate alege. ${areWhatsapp(c.personal)
      ? `${spune(c, 'hai să verificăm WhatsApp-ul')} ${c.personaj} încearcă să citească un grup.`
      : `Adminul rulează în PowerShell ${c.cmd('conector.js')} instaleaza whatsapp --loc "${c.caleLoc}", apoi scanezi codul QR cu telefonul (în WhatsApp, la „Dispozitive asociate”). După aceea, ${spune(c, 'hai să verificăm WhatsApp-ul').replace(/^În/, 'în')}`}`),
  },
  {
    id: 'ceas-programat', titlu: 'Ceasul programat în aplicație și rulat o dată', urma: 'disc',
    verifica: (c) => {
      const la = primaBataie(c.personal);
      return la ? { facut: true, urma: `pe disc: prima bătaie, ${dataScurta(ziLocala(new Date(la)))}` }
        : { facut: false, urma: 'pe disc', cum: `${spune(c, 'programează ceasul')} Dacă aplicația îi dă unealta de programări, o face și o rulează o dată; altfel îți dă pașii, câte unul.` };
    },
  },
  {
    // Prima repriză (R0) doar pune întrebări și nu lasă încă semne în profil, deci asistentul notează el începutul
    // (proba pe fictiv, raportul 45a: omul vedea „de făcut” după ce începuse).
    id: 'onboarding', titlu: 'Onboardingul început', urma: 'disc', notabil: true,
    verifica: (c) => (onboardingInceput(c.personal, c.fisa) || (c.note.onboarding && c.note.onboarding.merge === true)
      ? { facut: true, urma: c.fisa && c.fisa.onboarding === 'incheiat' ? 'pe disc: încheiat' : 'pe disc: în curs' }
      : { facut: false, urma: 'pe disc', cum: spune(c, 'hai să facem onboardingul') }),
  },
  {
    id: 'procese', titlu: (c) => `Alege ce face ${c.personaj} singur(ă): cel puțin un proces gata făcut, pus`, urma: 'disc',
    verifica: (c) => {
      const p = proceseleAsistentului(c.personal);
      return p.length ? { facut: true, urma: `pe disc: ${p.map((x) => `„${x.titlu}”`).join(', ')}` }
        : { facut: false, urma: 'pe disc', cum: `${spune(c, 'ce poți face singur(ă) pentru mine?')} Îți dă lista: dimineața (emailurile de peste noapte și agenda zilei) și seara (rezumatul grupurilor de WhatsApp, doar cu WhatsApp legat).` };
    },
  },
  {
    id: 'copie', titlu: 'Copia memoriei, în afara calculatorului', urma: 'disc',
    verifica: (c) => {
      const k = copiaMemoriei(c.personal);
      if (k.copie && k.neurcate === 0) return { facut: true, urma: `pe disc: legat de ${k.adresa || 'depozitul de la distanță'}, ultimul commit e acolo` };
      if (k.copie) {
        return { facut: false, urma: 'pe disc', cum: `Locul e legat de ${k.adresa || 'depozitul de la distanță'}, dar ${k.neurcate === 1 ? 'un commit n-a ajuns' : `${k.neurcate ?? 'câteva'} commituri n-au ajuns`} acolo. Pleacă singure la sfârșitul sesiunii; dacă rămân, ${spune(c, 'hai să facem copia memoriei').replace(/^În/, 'în')} ${c.personaj} le urcă și îți spune ce a mers.` };
      }
      return { facut: false, urma: 'pe disc', cum: `Pe github.com faci un depozit nou, privat și gol (fără README), de pildă „founderos-personal”, și copiezi adresa lui. Apoi, ${spune(c, 'hai să facem copia memoriei').replace(/^În/, 'în')} ${c.personaj} leagă locul de depozit (instaleaza.js copie <adresa>), urcă memoria și îți spune când a ajuns. În depozit ajung și conversațiile tale cu ${c.personaj}, de aceea e privat; secretele (fișierele .env) nu pleacă.` };
    },
  },
  {
    id: 'primul-rezultat', titlu: 'Primul rezultat a ajuns pe placa asistentului', urma: 'disc',
    verifica: (c) => {
      const p = proceseleAsistentului(c.personal);
      const la = primulRezultat(c.personal, p.map((x) => x.id));
      if (la) return { facut: true, urma: `pe disc: rularea din ${dataScurta(ziLocala(new Date(la)))}` };
      return { facut: false, urma: 'pe disc', cum: p.length
        ? `Nu e nimic de făcut: ceasul rulează procesul ales la ora lui, cu aplicația Claude deschisă și calculatorul treaz (ce rulează e pe abonamentul tău).`
        : 'Vine după ce alegi un proces: ceasul îl rulează la ora lui.' };
    },
  },
];

// Pașii fiecărui nivel. Nivelul 2 își adaugă aici lista lui (cu același fel de pași, pe contextul lui).
const NIVELURI = { 1: NIVEL_1 };

// Verificarea unui nivel pentru locul personal: { nivel, complet, pasi }.
function verificare(personal, { nivel = 1, env = process.env, program = PROGRAM, sistem = null } = {}) {
  const lista = NIVELURI[nivel];
  if (!lista) throw new Error(`Nivelul ${nivel} nu are încă verificare (sunt: ${Object.keys(NIVELURI).join(', ')}).`);
  const c = context(personal, { env, program, sistem });
  const pasi = lista.map((p) => {
    let r;
    try { r = p.verifica(c); } catch (e) { r = { facut: false, urma: 'necitit', cum: `Programul n-a putut verifica pasul: ${e.message}` }; }
    return {
      id: p.id, titlu: typeof p.titlu === 'function' ? p.titlu(c) : p.titlu, stare: r.facut ? 'facut' : 'de_facut',
      cum: r.facut ? '' : r.cum || '', optional: !!p.optional, urma: r.urma,
    };
  });
  return { nivel, complet: pasi.every((p) => p.optional || p.stare === 'facut'), pasi };
}

// Pașii pe care îi notează asistentul (urma e în contul omului).
const deLaAsistent = (nivel = 1) => (NIVELURI[nivel] || []).filter((p) => p.urma === 'asistent' || p.notabil).map((p) => p.id);

// Asistentul notează un pas: `merge` true sau false, cu ce a văzut. Rescrie `memorie/instalare.yaml`, păstrând
// ordinea pașilor; întoarce nota scrisă.
function noteaza(personal, pas, { merge, text = '', acum = new Date(), nivel = 1 } = {}) {
  const ale = deLaAsistent(nivel);
  if (!ale.includes(pas)) throw new Error(`„${pas}” nu e un pas pe care îl notează asistentul; sunt: ${ale.join(', ')}. Ceilalți se văd singuri, de pe disc.`);
  if (typeof merge !== 'boolean') throw new Error('Spune --merge sau --nu-merge "<ce ai văzut>".');
  const curat = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!merge && !curat) throw new Error('La --nu-merge spui și ce ai văzut: --nu-merge "<ce ai văzut>".');
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Nu există locul personal: ${personal}`);
  const fisa = fisaAsistentului(personal);
  const toate = note(personal);
  toate[pas] = { merge, la: ziLocala(acum), de: fisa && fisa.personaj ? String(fisa.personaj) : 'asistentul', ...(curat ? { text: curat } : {}) };
  const rand = (id) => {
    const n = toate[id];
    return `${id}: { merge: ${n.merge === true}, la: ${JSON.stringify(String(n.la || ''))}, de: ${JSON.stringify(String(n.de || ''))}${n.text ? `, text: ${JSON.stringify(String(n.text))}` : ''} }`;
  };
  const ids = [...ale.filter((id) => toate[id]), ...Object.keys(toate).filter((id) => !ale.includes(id))];
  const p = path.join(personal, cale.instalare());
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `# Ce a verificat asistentul prin conectori, la instalare (§22): un rând pe pas, cu data.\n# Scris de instaleaza.js noteaza; nu se editează de mână.\n${ids.map(rand).join('\n')}\n`);
  return toate[pas];
}

// ---------- Procesele gata făcute ale asistentului (§8) ----------

// Lista din care alege omul („Alege ce face <Personaj> singur(ă)”). Șabloanele, în `sabloane/procese/`.
const PROCESE_ASISTENT = [
  { id: 'dimineata', titlu: 'Dimineața', ce: 'emailurile de peste noapte și agenda zilei, în fiecare dimineață, între 7 și 9' },
  { id: 'seara', titlu: 'Seara', ce: 'rezumatul grupurilor de WhatsApp, cu taskurile propuse, în fiecare seară, între 19 și 21', cereWhatsapp: true },
];

// Lista, cu ce se poate alege acum pe acest calculator.
function proceseDeAles(personal) {
  const wa = areWhatsapp(personal);
  const puse = new Set(model.procese(personal).map((p) => p.id));
  return PROCESE_ASISTENT.map((p) => ({ ...p, pus: puse.has(p.id), sePoate: !p.cereWhatsapp || wa, ...(p.cereWhatsapp && !wa ? { motiv: 'cere WhatsApp legat pe acest calculator (conector.js instaleaza whatsapp)' } : {}) }));
}

// Pune în locul personal procesul ales, cu asistentul ca rol și omul locului ca gazdă (`raport.instaleazaProcesul`).
// Un proces deja pus rămâne cum l-a lăsat omul (îl schimbă vorbind cu asistentul): nu se rescrie.
function alegeProces(personal, id) {
  const p = proceseDeAles(personal).find((x) => x.id === id);
  if (!p) throw new Error(`„${id}” nu e în listă; sunt: ${PROCESE_ASISTENT.map((x) => x.id).join(', ')}.`);
  if (dateLoc(personal).fel !== 'personal') throw new Error('Procesele asistentului se pun doar în locul personal.');
  if (p.pus) return { id, pus: false, deja: true, fisiere: [] };
  if (!p.sePoate) throw new Error(`„${p.titlu}” ${p.motiv}.`);
  const fisiere = require('./raport').instaleazaProcesul(personal, id);
  return { id, pus: true, deja: false, fisiere: [...fisiere] };
}

// Verificarea, ca text pentru om: pașii cu bifă și, la primul rămas, „ce faci acum” întreg.
function text(v) {
  const tinute = v.pasi.filter((p) => !p.optional);
  const facute = tinute.filter((p) => p.stare === 'facut').length;
  const primul = v.pasi.find((p) => p.stare === 'de_facut' && !p.optional) || v.pasi.find((p) => p.stare === 'de_facut');
  const randuri = v.pasi.map((p) => `  ${p.stare === 'facut' ? '[x]' : '[ ]'} ${p.titlu}${p.optional ? ' (dacă vrei)' : ''}${p.stare === 'facut' ? ` · ${p.urma}` : ''}`);
  const cap = v.complet ? `Nivelul ${v.nivel}, complet.` : `Instalarea, nivelul ${v.nivel}: ${facute} din ${tinute.length} pași.`;
  const acum = primul ? `\n\nCe faci acum: ${primul.titlu}.\n${primul.cum}` : '';
  return `${cap}\n${randuri.join('\n')}${acum}\n`;
}

module.exports = {
  verificare, noteaza, text, programul, note, deLaAsistent, dataScurta, areWhatsapp, proceseleAsistentului,
  proceseDeAles, alegeProces, copiaMemoriei, leagaCopia, PROCESE_ASISTENT, NIVELURI, NODE_MINIM,
};
