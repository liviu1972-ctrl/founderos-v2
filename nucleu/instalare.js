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
// `stare` `facut` | `de_facut`. Un nivel e o listă de pași în `NIVELURI`. Nivelul 2 (organizația) se verifică pe
// fiecare organizație de pe calculator, pentru omul din locul personal (docs/niveluri/nivelul-2-plan.md §3).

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
// …și cu biblioteca lui aici: pe al doilea calculator al omului, conectorul vine prin Git, biblioteca nu (30 dec.).
const whatsappDeInstalat = (personal, env) => !conectori.toate(personal).some((p) => Object.hasOwn(p.actiuni, 'citeste-whatsapp') && conectori.areBiblioteca(p, env));
// Asociat pe acest calculator (din `stare.json` al componentei, ca în Legături).
const asociereaWhatsapp = (env) => require('./starea-legaturilor').asociereaWhatsapp(env);
// Al doilea cont Gmail (7 dec.): conectorul propriu de email cu autorizare, instalat la om, și starea lui, de pe disc.
const gmailSecundar = (personal) => { try { return conectori.instalatiLa(personal).find((p) => p.forma === 'propriu' && p.capacitati.includes('email') && p.autorizare) || null; } catch { return null; } };
const stareaAutorizarii = (p, env = process.env) => { try { return require(path.join(p.dir, p.autorizare)).stare({ env }); } catch { return null; } };
// Legat pe acest calculator, pentru rutina „Emailul secundar” (10 dec., §19, 135): și când e de reconectat (a fost
// legat; rezumatul spune eroarea), nu și când n-a fost legat niciodată.
const cuGmailSecundar = (personal, env = process.env) => { const p = gmailSecundar(personal); const s = p ? stareaAutorizarii(p, env) : null; return !!(s && (s.legat || s.deReconectat)); };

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
  return leaga(personal, adresa, { timeout, fel: 'personal' });
}

// La fel, pentru o organizație (nivelul 2, `instaleaza.js organizatie copie`): depozitul ei e cel din care intră colegii.
function leagaCopiaOrganizatiei(org, adresa, { timeout = 180000 } = {}) {
  return leaga(org, adresa, { timeout, fel: 'organizatie' });
}

function leaga(loc, adresa, { timeout, fel }) {
  const S = require('./sincronizare');
  const a = String(adresa || '').trim();
  const personal = fel === 'personal';
  if (!ADRESA.test(a)) throw new Error(`„${a}” nu arată a adresă de depozit. Pe github.com, la depozitul nou, butonul „Code” dă adresa, de forma https://github.com/<cont>/${personal ? 'founderos-personal' : path.basename(loc)}.git.`);
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) throw new Error(personal ? `Nu există locul personal: ${loc}` : `Nu există organizația: ${loc}`);
  if (personal && dateLoc(loc).fel !== 'personal') throw new Error('Copia memoriei se leagă de aici doar pentru locul personal.');
  if (!personal && dateLoc(loc).fel === 'personal') throw new Error('Locul personal se leagă cu instaleaza.js copie <adresa>, nu ca organizație.');
  const numeLoc = personal ? 'Locul personal' : `Locul organizației „${dateLoc(loc).nume || path.basename(loc)}”`;
  return require('./lacat').subLacat(path.join(loc, '.git', 'founderos-sync.lock'), () => {
    const st = S.stareRepo(loc);
    if (!st.ok) throw new Error(`Nu pot lega locul: ${st.motiv}.`);
    const remote = st.remote || 'origin';
    const g = (args, opt = {}) => S.git(loc, args, opt);
    const are = g(['remote', 'get-url', remote]);
    const acum = are.cod === 0 ? are.out.trim() : null;
    if (acum && acum !== a) throw new Error(`${numeLoc} e legat deja de alt depozit (${faraParola(acum)}). Nu-l leg și de ${faraParola(a)}: ar fi două copii care nu se știu una pe alta. Dacă cel vechi nu mai e bun, îl scoate cineva care știe Git (git remote remove ${remote}), apoi se rulează din nou.`);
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
    const c = copiaMemoriei(loc);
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

// Un pas de la asistent: făcut când asistentul a notat că merge; altfel „cum” spune ce s-a văzut ultima oară. La un pas
// „dacă vrei”, omul poate spune că nu-l vrea (`noteaza <pas> --nu-vreau`, proba 122): rămâne nefăcut, cu urma
// „nu-l vrei”, iar „Ce faci acum” și pornirea sesiunilor nu i-l mai amintesc.
const NU_VREA = 'nu-l vrei';
function dinNote(id, cerere) {
  return (c) => {
    const n = c.note[id];
    const de = n && n.de ? n.de : c.personaj;
    if (n && n.merge === true) return { facut: true, urma: `verificat de ${de}, ${dataScurta(n.la)}` };
    if (n && n.nu_vreau === true) return { facut: false, urma: `${NU_VREA} (spus lui ${de}, ${dataScurta(n.la)})`, cum: `Ai spus că nu-l vrei. Dacă te răzgândești: ${cerere(c).replace(/^Dacă vrei[:;]\s*/, '')}` };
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
      if (s.claude === null) lipsa.push('comanda Claude Code, cu care pornesc asistenții: o instalezi în PowerShell cu „irm https://claude.ai/install.ps1 | iex”, apoi închizi și redeschizi PowerShell');
      if (s.git && (!s.nume || !s.email)) lipsa.push(`identitatea Git: o pune comanda de instalare (${c.cmd('instaleaza.js')} --nume "<Numele>" --email <adresa> --asistent "<Personaj>")`);
      return lipsa.length ? { facut: false, urma: 'pe disc', cum: `Lipsește ${lipsa.join('; ')}.` } : { facut: true, urma: `pe disc: Node ${s.node}, Git ${s.git}, ${s.nume}` };
    },
  },
  {
    id: 'loc-personal', titlu: 'Locul personal, cu asistentul personal numit', urma: 'disc',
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
    // Fără nicio comandă (7 dec., hotărârea lui Liviu): neinstalat, programul de instalare, pornit din nou, cu „d” la
    // WhatsApp; instalat, dar neasociat, „Asociază” din Legături; asociat, verificarea cu asistentul.
    verifica: dinNote('whatsapp', (c) => {
      const verifica = spune(c, 'hai să verificăm WhatsApp-ul');
      const dupa = `După aceea, ${verifica.replace(/^În/, 'în')}`;
      let cum;
      if (whatsappDeInstalat(c.personal, c.env)) {
        const programul = path.join(c.program, 'instalare', 'instaleaza-founderos.cmd').replace(/\//g, '\\');
        cum = `Adminul pornește din nou programul de instalare (dublu clic pe ${programul}) și răspunde „d” la întrebarea despre WhatsApp: instalează conectorul și deschide fereastra cu codul QR, pe care îl scanezi cu telefonul (în WhatsApp, la „Dispozitive asociate”). ${dupa}`;
      } else if (!asociereaWhatsapp(c.env).asociat) {
        cum = `Apeși „Asociază” la WhatsApp, în Legăturile aplicației founderOS (jos, în meniu), și scanezi cu telefonul codul din fereastra deschisă pe calculator (în WhatsApp, la „Dispozitive asociate”). ${dupa}`;
      } else cum = `${verifica} ${c.personaj} încearcă să citească un grup.`;
      return `Dacă vrei; fără el, grupurile de WhatsApp nu intră în pagina dimineții. ${cum}`;
    }),
  },
  {
    // Al doilea cont Gmail (7 dec.; §19, 99; docs/gmail-secundar.md §4): se vede și de pe disc (autorizarea legată), iar
    // asistentul îl notează după o căutare încercată. Programul de instalare face pașii și sare peste ce e făcut, deci
    // e același drum și pentru un conector instalat, dar nelegat; doar o legătură căzută se reface cu `conecteaza`.
    id: 'gmail-secundar', titlu: 'Gmail secundar legat', optional: true, urma: 'asistent',
    verifica: (c) => {
      const p = gmailSecundar(c.personal);
      const s = p ? stareaAutorizarii(p, c.env) : null;
      const n = c.note['gmail-secundar'];
      if (s && s.legat && !(n && n.merge === false && !n.nu_vreau)) return { facut: true, urma: `pe disc: legat, ${s.cont || 'contul secundar'}` };
      const programul = path.join(c.program, 'instalare', 'instaleaza-gmail-secundar.cmd').replace(/\//g, '\\');
      return dinNote('gmail-secundar', (x) => (p && s && s.deReconectat
        ? `Dacă vrei; e al doilea cont Gmail, pe care îl citește ${x.personaj}. E de reconectat: rulezi în PowerShell node "${path.join(p.dir, p.autorizare)}" conecteaza${s.cont ? ` --cont ${s.cont}` : ''} și accepți în pagina Google.`
        : `Dacă vrei: dublu clic pe ${programul}; te duce pas cu pas prin clientul Google, cheile, instalarea conectorului și legarea celui de-al doilea cont Gmail. După legare, ${spune(x, 'hai să verificăm Gmail-ul secundar').replace(/^În/, 'în')}`))(c);
    },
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
    // 10 dec. (hotărârea lui Liviu, §19, 124): orice rutină a omului în locul personal, dintr-un exemplu sau făcută de el
    // cu asistentul; întreținerea (somnul locului, `grup: founderos`) nu se numără, iar una pusă pe pauză nici ea
    id: 'procese', titlu: (c) => `Alege prima rutină: cel puțin o rutină în locul personal, dintr-un exemplu sau făcută cu ${c.personaj}`, urma: 'disc',
    verifica: (c) => {
      const p = proceseleAsistentului(c.personal);
      return p.length ? { facut: true, urma: `pe disc: ${p.map((x) => `„${x.titlu}”`).join(', ')}` }
        : { facut: false, urma: 'pe disc', cum: `${spune(c, 'ce poți face singur(ă) pentru mine?')} Îți arată câteva exemple (dimineața, cu tot ce a venit și taskurile propuse; seara, cu rezumatul zilei): alegi unul, îl schimbi sau îi spui ce vrei, iar ${c.personaj} face rutina de la zero.` };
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
    id: 'primul-rezultat', titlu: 'Primul rezultat a ajuns pe placa asistentului personal', urma: 'disc',
    verifica: (c) => {
      const p = proceseleAsistentului(c.personal);
      const la = primulRezultat(c.personal, p.map((x) => x.id));
      if (la) return { facut: true, urma: `pe disc: rularea din ${dataScurta(ziLocala(new Date(la)))}` };
      return { facut: false, urma: 'pe disc', cum: p.length
        ? `Nu e nimic de făcut: ceasul rulează rutina aleasă la ora ei, cu aplicația Claude deschisă și calculatorul treaz, sau în cloud, dacă l-ai pornit (ce rulează e pe abonamentul tău).`
        : 'Vine după ce alegi o rutină: ceasul o rulează la ora ei.' };
    },
  },
];

// ---------- Nivelul 2: organizația (docs/niveluri/nivelul-2-plan.md §3) ----------
// Verificarea se face pe fiecare organizație de pe calculator, pentru omul de la calculator (cel din locul personal).
// Fondatorul e administratorul agenților organizației (`admin_agenti`) și vede toți pașii; un coleg vede doar pașii
// marcați `siColegul`. Fără `admin_agenti`, omul de la calculator e socotit fondator.

// Pachetul asistentului de sistem (asistentul de sistem, metodologia 1.4, §12): vine cu programul, iar locul
// pachetelor e sursă doar cu o versiune publicată mai nouă (`nucleu/asistentul-de-sistem.js`, raportul 119).
const { PACHET_SISTEM, NUME: NUME_DE_SISTEM, personajul } = require('./asistentul-de-sistem');

// De unde s-ar pune asistentul de sistem: { dir, versiune, deLa: 'program' | 'atelier' }, sau null când nu e nicăieri.
const pachetulDeSistem = (radacinaFounderos) => require('./asistentul-de-sistem').sursa(radacinaFounderos);

// Omul de la calculator: primul membru al locului personal, cu numele lui. → { id, nume } sau null.
function omulPersonal(personal) {
  const { citesteYaml } = require('./structura');
  const m = (citesteYaml(path.join(personal, 'membri.yaml')).membri || [])[0];
  return m && m.id ? { id: String(m.id), nume: String(m.nume || m.id) } : null;
}

// Membrii organizației, cu numele lor: [{ id, nume, nivel }].
function membriiOrganizatiei(org) {
  const { citesteYaml } = require('./structura');
  return (citesteYaml(path.join(org, 'membri.yaml')).membri || []).filter((m) => m && m.id).map((m) => ({ id: String(m.id), nume: String(m.nume || m.id), nivel: String(m.nivel || '') }));
}

// Numele din Git cu care lucrează omul în organizație (cel local bate cel global), sau null.
function numeleDinGit(org, env = process.env) {
  const r = spawnSync('git', ['config', 'user.name'], { cwd: org, env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  return r.error || r.status !== 0 ? null : String(r.stdout).trim() || null;
}

// Ultimul commit al fiecărui membru, din autorii Git ai organizației (toate ramurile, și cele aduse de la distanță):
// numele autorului se potrivește cu membrii pe id sau pe nume, ca la `om.omulDeAici`. → { <id>: <data ISO> }.
function ultimeleCommituri(org, env = process.env) {
  const r = spawnSync('git', ['log', '--all', '--format=%an%x09%aI'], { cwd: org, env, encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) return {};
  const { membrul } = require('./om');
  const dupaNume = new Map();
  const out = {};
  for (const l of String(r.stdout).split('\n')) {
    const [autor, la] = l.split('\t');
    if (!autor || !la) continue;
    if (!dupaNume.has(autor)) dupaNume.set(autor, membrul(org, autor));
    const m = dupaNume.get(autor);
    if (m && m.id && !out[m.id]) out[String(m.id)] = la.trim();
  }
  return out;
}

// Procesele puse de un pachet (din manifestele rolurilor, `roluri/<id>/pachet.json`): nu sunt scrise în organizație.
function proceseleDinPachete(org) {
  const ids = new Set();
  let roluri = [];
  try { roluri = fs.readdirSync(path.join(org, 'roluri')); } catch { return ids; }
  for (const r of roluri) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(org, 'roluri', r, 'pachet.json'), 'utf8'));
      for (const rel of Object.keys(m.fisiere || {})) { const x = /^operational\/procese\/([^/]+)\//.exec(rel); if (x) ids.add(x[1]); }
    } catch { /* rol fără pachet */ }
  }
  return ids;
}

// Primul proces al organizației, scris în ea și păstrat (în Git): nu al programului (`grup: founderos`, cum e somnul
// locului) și nu venit dintr-un pachet. → procesul sau null.
function primulProces(org, env = process.env) {
  const dinPachete = proceseleDinPachete(org);
  // cu măcar o activitate: harta pusă de asistentul de sistem la onboarding are procesele ca niște cutii, fără activități
  // (raportul 119), iar o cutie nu e încă un proces scris
  const ale = model.procese(org).filter((p) => p.grup !== 'founderos' && !dinPachete.has(p.id) && (p.activitati || []).length > 0);
  if (!ale.length) return null;
  const r = spawnSync('git', ['ls-files', '--', cale.procese()], { cwd: org, env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  const pastrate = new Set(String(r.stdout || '').split('\n').map((l) => (/^operational\/procese\/([^/]+)\/proces\.md$/.exec(l.trim()) || [])[1]).filter(Boolean));
  return ale.find((p) => pastrate.has(p.id)) || null;
}

function contextOrganizatie(org, { env = process.env, program = PROGRAM, sistem = null, nivel1 = null } = {}) {
  const { locPersonal, radacina: radacinaLoc } = require('./structura');
  const personal = locPersonal(org);
  const c1 = context(personal, { env, program, sistem });
  const d = dateLoc(org);
  // membrul simplu, fără loc personal (22 dec.): omul e cel din numele din Git, ca în sesiunile organizației
  const faraLocPersonal = !fs.existsSync(path.join(personal, 'loc.yaml'));
  const dinGit = () => {
    const nume = numeleDinGit(org, env);
    const m = nume ? require('./om').membrul(org, nume) : null;
    return m ? { id: String(m.id), nume: String(m.nume || m.id) } : { id: nume ? require('./om').slug(nume) : '', nume: nume || '' };
  };
  const om = faraLocPersonal ? dinGit() : omulPersonal(personal) || { id: String(c1.om || ''), nume: String(c1.om || '') };
  const membrii = membriiOrganizatiei(org);
  const admin = String(d.admin_agenti || '');
  const fisaDeSistem = (() => { try { return frontmatter(fs.readFileSync(path.join(org, cale.fisa(PACHET_SISTEM)), 'utf8')).date || {}; } catch { return null; } })();
  const win = (p) => p.replace(/\//g, '\\');
  return {
    ...c1, org, personal, faraLocPersonal, d, om, membrii, admin, numeAdmin: (membrii.find((m) => m.id === admin) || {}).nume || admin,
    coleg: !!admin && admin !== om.id, numeOrg: String(d.nume || path.basename(org)), idOrg: path.basename(org), caleOrg: win(org),
    fisaDeSistem, pachetDeSistem: pachetulDeSistem(radacinaLoc(org)), env,
    nivel1: nivel1 || verificare(personal, { nivel: 1, env, program, sistem: c1.sistem }),
  };
}

// Ce scrie omul în organizație ca să cheme pe cineva: asistentul de sistem, dacă e pus și pornit, altfel asistentul lui.
const asistentulDeSistem = (c) => personajul(PACHET_SISTEM, c.fisaDeSistem) || NUME_DE_SISTEM;
const deSistemPornit = (c) => !!c.fisaDeSistem && c.fisaDeSistem.stare !== 'pregatit';
const inOrganizatie = (c, text) => `În aplicația Claude, în organizație (${c.caleOrg}), scrii: „${text}”.`;

const NIVEL_2 = [
  {
    id: 'nivel-1', titlu: 'Nivelul 1, complet pe acest calculator', siColegul: true, urma: 'disc',
    // membrul simplu n-are loc personal: nivelul 1 rămâne „dacă vrei”
    optional: (c) => c.faraLocPersonal,
    verifica: (c) => {
      if (c.faraLocPersonal) return { facut: false, urma: 'fără loc personal', cum: `Lucrezi fără loc personal, ca membru simplu: asistentul personal nu te însoțește. Dacă îl vrei, faci nivelul 1: ${c.cmd('instaleaza.js')} --nume "${c.om.nume || '<Numele>'}" --email <adresa> --asistent "<Personaj>".` };
      if (c.nivel1.complet) return { facut: true, urma: 'pe disc: nivelul 1 complet' };
      const p = c.nivel1.pasi.find((x) => x.stare === 'de_facut' && !x.optional);
      return { facut: false, urma: 'pe disc', cum: `Întâi termini nivelul 1, în locul personal. Pasul rămas: ${p ? `${p.titlu}. ${p.cum}` : 'îl arată instaleaza.js stare.'}` };
    },
  },
  {
    id: 'loc-organizatie', titlu: 'Locul organizației, cu tine în membri', siColegul: true, urma: 'disc',
    verifica: (c) => {
      const m = c.membrii.find((x) => x.id === c.om.id);
      if (m) return { facut: true, urma: `pe disc: ${c.caleOrg}, tu ești „${m.nume}”` };
      return { facut: false, urma: 'pe disc', cum: `Nu ești în membrii organizației (membri.yaml): ${c.om.nume} („${c.om.id}”) lipsește. ${c.coleg ? `Îi spui lui ${c.numeAdmin} să te adauge, cu id-ul „${c.om.id}”, apoi aduci schimbarea deschizând organizația în aplicația Claude.` : `Te adaugi în membri.yaml, cu id-ul „${c.om.id}” și nivelul admin.`}` };
    },
  },
  {
    id: 'organizatie-deschisa', titlu: 'Organizația deschisă în aplicația Claude', siColegul: true, urma: 'disc',
    verifica: (c) => {
      if (sesiunePornita(c.org)) return { facut: true, urma: 'pe disc: o sesiune pornită în organizație' };
      const ce = !c.coleg && deSistemPornit(c) ? `${asistentulDeSistem(c)}, hai să facem onboardingul` : c.faraLocPersonal ? 'Ce e organizația aceasta?' : `${c.personaj}, ce e organizația aceasta?`;
      return { facut: false, urma: 'prima sesiune pornită în organizație', cum: `Deschizi aplicația Claude, fila Code, și faci un „environment” nou cu folderul ${c.caleOrg} (chiar el, nu folderul de deasupra), în modul „Auto”. Acolo scrii: „${ce}”.${(c.coleg || !deSistemPornit(c)) && !c.faraLocPersonal ? ` ${c.personaj} te însoțește și acolo.` : ''}` };
    },
  },
  {
    id: 'git-nume', titlu: 'Numele tău din Git, același cu cel din membri', siColegul: true, urma: 'disc',
    verifica: (c) => {
      const nume = numeleDinGit(c.org, c.env);
      const m = nume ? require('./om').membrul(c.org, nume) : null;
      if (m && String(m.id) === c.om.id) return { facut: true, urma: `pe disc: „${nume}”` };
      const eu = c.membrii.find((x) => x.id === c.om.id);
      const bun = eu ? eu.nume : c.om.nume;
      const { slug } = require('./om');
      if (!eu && nume && c.faraLocPersonal) return { facut: false, urma: 'pe disc', cum: `Numele tău din Git („${nume}”) se potrivește cu membri.yaml după ce ești adăugat(ă) acolo exact cu acest nume (pasul „Locul organizației, cu tine în membri”).` };
      if (!eu && nume && [c.om.id, slug(c.om.nume)].includes(slug(nume))) return { facut: false, urma: 'pe disc', cum: `Numele tău din Git („${nume}”) e cel din locul tău personal; se potrivește cu membri.yaml după ce ești adăugat(ă) acolo cu același nume (pasul „Locul organizației, cu tine în membri”).` };
      return { facut: false, urma: 'pe disc', cum: `${nume ? `Numele tău din Git e „${nume}”, care nu e al tău ${eu ? 'în membri.yaml' : 'nici în locul personal'}` : 'Git nu are numele tău'}: commiturile și taskurile tale ar purta alt nume. Rulezi în PowerShell: git config --global user.name "${bun}"` };
    },
  },
  {
    id: 'asistentul-de-sistem', titlu: 'Asistentul de sistem pornit, cu onboardingul început', urma: 'disc',
    verifica: (c) => {
      const f = c.fisaDeSistem;
      if (f && deSistemPornit(c) && f.onboarding && f.onboarding !== 'de-facut') return { facut: true, urma: `pe disc: onboardingul ${f.onboarding === 'incheiat' ? 'încheiat' : 'în curs'}` };
      if (!f && !c.pachetDeSistem) return { facut: false, urma: 'pe disc', cum: `Pachetul asistentului de sistem lipsește din program (sabloane\\pachete\\${PACHET_SISTEM}). Aduci programul la zi, apoi rulezi din nou ${c.cmd('instaleaza.js')} organizatie --id ${c.idOrg}, care îl pune.` };
      if (!f) return { facut: false, urma: 'pe disc', cum: `Pachetul asistentului de sistem e pe calculator, dar nu e pus în organizație. Rulezi în PowerShell: ${c.cmd('instaleaza.js')} organizatie --id ${c.idOrg}.` };
      if (!deSistemPornit(c)) return { facut: false, urma: 'pe disc', cum: `Asistentul de sistem e pus, dar nepornit. ${inOrganizatie(c, `pornește ${asistentulDeSistem(c)}`)}` };
      return { facut: false, urma: 'pe disc', cum: inOrganizatie(c, `${asistentulDeSistem(c)}, hai să facem onboardingul`) };
    },
  },
  {
    id: 'strategie', titlu: 'Strategia și proiectul implementării', urma: 'disc',
    verifica: (c) => {
      const s = model.strategii(c.org);
      const p = model.proiecte(c.org).find((x) => s.some((y) => y.id === x.strategie));
      if (p) return { facut: true, urma: `pe disc: „${(s.find((y) => y.id === p.strategie) || {}).titlu || p.strategie}”, cu proiectul „${p.titlu}”` };
      const cere = 'hai să facem strategia (măcar titlul) și, sub ea, proiectul implementării founderOS';
      return { facut: false, urma: 'pe disc', cum: deSistemPornit(c) ? inOrganizatie(c, `${asistentulDeSistem(c)}, ${cere}`) : inOrganizatie(c, `${c.personaj}, ${cere}`) };
    },
  },
  {
    // obligatorie când organizația are mai mulți membri: fără ea, colegul n-are de unde intra (plan, §7, punctul 2)
    id: 'copie-organizatie', titlu: 'Copia organizației pe GitHub, cu ultimul commit acolo', urma: 'disc',
    optional: (c) => c.membrii.length <= 1,
    verifica: (c) => {
      const k = copiaMemoriei(c.org);
      if (k.copie && k.neurcate === 0) return { facut: true, urma: `pe disc: legată de ${k.adresa || 'depozitul de la distanță'}, ultimul commit e acolo` };
      const comanda = (adresa) => `${c.cmd('instaleaza.js')} organizatie copie ${adresa} --loc ${c.idOrg}`;
      if (k.copie) return { facut: false, urma: 'pe disc', cum: `Organizația e legată de ${k.adresa || 'depozitul de la distanță'}, dar ${k.neurcate === 1 ? 'un commit n-a ajuns' : `${k.neurcate ?? 'câteva'} commituri n-au ajuns`} acolo. Pleacă singure la sfârșitul sesiunii; dacă rămân, rulezi în PowerShell: ${comanda(k.adresa || '<adresa>')}.` };
      return { facut: false, urma: 'pe disc', cum: `Pe github.com faci un depozit nou, privat și gol (fără README), de pildă „${c.idOrg}”, și copiezi adresa lui. Apoi rulezi în PowerShell: ${comanda('<adresa>')}. Colegii intră apoi din el, fiecare de pe calculatorul lui.` };
    },
  },
  {
    // „colegul a lucrat aici” se vede din autorii commiturilor, fără un fișier nou (plan, §7, punctul 4)
    id: 'colegii', titlu: 'Fiecare coleg a lucrat aici', urma: 'disc',
    optional: (c) => c.membrii.filter((m) => m.id !== c.om.id).length === 0,
    verifica: (c) => {
      const colegi = c.membrii.filter((m) => m.id !== c.om.id);
      if (!colegi.length) return { facut: false, urma: 'pe disc', cum: `Organizația n-are încă alți membri. Când lucrezi cu alții, îi adaugi în membri.yaml${deSistemPornit(c) ? ' prin asistentul de sistem' : ''}, le dai acces la depozit pe github.com, iar fiecare rulează pe calculatorul lui: ${c.cmd('instaleaza.js')} intra <adresa depozitului>.` };
      const ultim = ultimeleCommituri(c.org, c.env);
      const randuri = colegi.map((m) => (ultim[m.id] ? `${m.nume}, ultimul commit pe ${dataScurta(ziLocala(new Date(ultim[m.id])))}` : null));
      const lipsa = colegi.filter((m) => !ultim[m.id]);
      if (!lipsa.length) return { facut: true, urma: `din Git: ${randuri.join('; ')}` };
      const k = copiaMemoriei(c.org);
      return { facut: false, urma: 'din Git', cum: `${lipsa.map((m) => m.nume).join(', ')} n-${lipsa.length > 1 ? 'au' : 'a'} lucrat încă aici. Fiecare rulează pe calculatorul lui: ${c.cmd('instaleaza.js')} intra ${k.adresa || '<adresa depozitului>'}, apoi deschide organizația în aplicația Claude. Commitul ajunge aici la următoarea sesiune deschisă în organizație.${randuri.some(Boolean) ? ` Au lucrat: ${randuri.filter(Boolean).join('; ')}.` : ''}` };
    },
  },
  {
    id: 'primul-proces', titlu: 'Primul proces, scris cu asistentul de sistem și păstrat', urma: 'disc',
    verifica: (c) => {
      const p = primulProces(c.org, c.env);
      if (p) return { facut: true, urma: `pe disc: „${p.titlu}”` };
      return { facut: false, urma: 'pe disc', cum: deSistemPornit(c) ? inOrganizatie(c, `${asistentulDeSistem(c)}, hai să scriem primul proces`) : inOrganizatie(c, `${c.personaj}, hai să scriem primul proces`) };
    },
  },
  {
    id: 'somn-organizatie', titlu: 'Somnul organizației a rulat o dată, pe ceasul ei', urma: 'disc',
    verifica: (c) => {
      const r = ceas.randuri(c.org).find((x) => x.id === 'consolidare' && ['reusita', 'recuperata', 'sarita'].includes(x.rezultat));
      if (r) return { facut: true, urma: `pe disc: prima rulare, ${dataScurta(ziLocala(new Date(r.inceput)))}` };
      if (!c.admin) return { facut: false, urma: 'pe disc', cum: 'Organizația n-are administrator al agenților (admin_agenti în loc.yaml): nimeni nu-i rulează somnul. Îl scrii în loc.yaml, cu id-ul tău.' };
      // cu ceasul în cloud, somnul (fără unelte) rulează acolo (raportul 151c, 7)
      if (ceas.ceasInCloud(c.org)) return { facut: false, urma: 'pe disc', cum: 'Nu e nimic de făcut: ceasul organizației din cloud rulează somnul în fiecare noapte, și cu calculatorul închis.' };
      const ales = String(c.loc.calculator_ceas || '');
      const aici = ceas.calculatorul(c.env);
      if (ales && ales !== aici) return { facut: false, urma: 'pe disc', cum: `Somnul organizației îl rulează ceasul tău, care e pus pe „${ales}”, nu pe acest calculator („${aici}”): acolo rulează, noaptea, cu aplicația Claude deschisă.` };
      return { facut: false, urma: 'pe disc', cum: 'Nu e nimic de făcut: ceasul acestui calculator rulează somnul organizației în fiecare noapte, cu aplicația Claude deschisă și calculatorul treaz.' };
    },
  },
];

// Pașii fiecărui nivel, cu același fel de pași; nivelul 2 se verifică pe o organizație.
const NIVELURI = { 1: NIVEL_1, 2: NIVEL_2 };

// Verificarea unui nivel: { nivel, complet, pasi }. La nivelul 1, `loc` e locul personal; la nivelul 2, o organizație,
// iar verificarea are și { organizatie: { id, nume, cale }, rol: 'fondator' | 'coleg' }; colegul vede doar pașii lui.
function verificare(loc, { nivel = 1, env = process.env, program = PROGRAM, sistem = null, nivel1 = null } = {}) {
  const lista = NIVELURI[nivel];
  if (!lista) throw new Error(`Nivelul ${nivel} nu are încă verificare (sunt: ${Object.keys(NIVELURI).join(', ')}).`);
  const c = nivel === 2 ? contextOrganizatie(loc, { env, program, sistem, nivel1 }) : context(loc, { env, program, sistem });
  const pasi = lista.filter((p) => !c.coleg || p.siColegul).map((p) => {
    let r;
    try { r = p.verifica(c); } catch (e) { r = { facut: false, urma: 'necitit', cum: `Programul n-a putut verifica pasul: ${e.message}` }; }
    return {
      id: p.id, titlu: typeof p.titlu === 'function' ? p.titlu(c) : p.titlu, stare: r.facut ? 'facut' : 'de_facut',
      cum: r.facut ? '' : r.cum || '', optional: typeof p.optional === 'function' ? !!p.optional(c) : !!p.optional, urma: r.urma,
    };
  });
  const v = { nivel, complet: pasi.every((p) => p.optional || p.stare === 'facut'), pasi };
  if (nivel === 2) Object.assign(v, { organizatie: { id: c.idOrg, nume: c.numeOrg, cale: c.caleOrg }, rol: c.coleg ? 'coleg' : 'fondator' });
  return v;
}

// Organizațiile de pe calculator, fără ateliere (`atelier: true` în loc.yaml, cum e locul pachetelor).
function organizatiile(personal) {
  const { locurile, felulLocului } = require('./structura');
  return locurile(personal).filter((x) => felulLocului(x) === 'organizatie' && dateLoc(x).atelier !== true);
}

// Nivelul 2 pe fiecare organizație de pe calculator, cu nivelul 1 socotit o singură dată.
function verificareOrganizatii(personal, { env = process.env, program = PROGRAM, sistem = null, nivel1 = null } = {}) {
  const s = sistem || programul({ env });
  const n1 = nivel1 || verificare(personal, { nivel: 1, env, program, sistem: s });
  return organizatiile(personal).map((org) => verificare(org, { nivel: 2, env, program, sistem: s, nivel1: n1 }));
}

// Pașii pe care îi notează asistentul (urma e în contul omului).
const deLaAsistent = (nivel = 1) => (NIVELURI[nivel] || []).filter((p) => p.urma === 'asistent' || p.notabil).map((p) => p.id);

// Asistentul notează un pas: `merge` true sau false, cu ce a văzut; la un pas „dacă vrei”, și `nuVreau` (omul a spus
// că nu-l vrea; proba 122). Rescrie `memorie/instalare.yaml`, păstrând ordinea pașilor; întoarce nota scrisă.
function noteaza(personal, pas, { merge, text = '', acum = new Date(), nivel = 1, nuVreau = false } = {}) {
  const ale = deLaAsistent(nivel);
  if (!ale.includes(pas)) throw new Error(`„${pas}” nu e un pas pe care îl notează asistentul personal; sunt: ${ale.join(', ')}. Ceilalți se văd singuri, de pe disc.`);
  if (nuVreau) {
    const p = (NIVELURI[nivel] || []).find((x) => x.id === pas);
    if (!p || p.optional !== true) throw new Error(`„${pas}” nu e un pas „dacă vrei”: --nu-vreau e doar pentru ${(NIVELURI[nivel] || []).filter((x) => x.optional === true && ale.includes(x.id)).map((x) => x.id).join(', ')}.`);
    merge = false;
  }
  if (typeof merge !== 'boolean') throw new Error('Spune --merge sau --nu-merge "<ce ai văzut>"; la un pas „dacă vrei”, și --nu-vreau.');
  const curat = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!merge && !curat && !nuVreau) throw new Error('La --nu-merge spui și ce ai văzut: --nu-merge "<ce ai văzut>".');
  if (!fs.existsSync(path.join(personal, 'loc.yaml'))) throw new Error(`Nu există locul personal: ${personal}`);
  const fisa = fisaAsistentului(personal);
  const toate = note(personal);
  toate[pas] = { merge, la: ziLocala(acum), de: fisa && fisa.personaj ? String(fisa.personaj) : 'asistentul', ...(curat ? { text: curat } : {}), ...(nuVreau ? { nu_vreau: true } : {}) };
  const rand = (id) => {
    const n = toate[id];
    return `${id}: { merge: ${n.merge === true}, la: ${JSON.stringify(String(n.la || ''))}, de: ${JSON.stringify(String(n.de || ''))}${n.text ? `, text: ${JSON.stringify(String(n.text))}` : ''}${n.nu_vreau === true ? ', nu_vreau: true' : ''} }`;
  };
  const ids = [...ale.filter((id) => toate[id]), ...Object.keys(toate).filter((id) => !ale.includes(id))];
  const p = path.join(personal, cale.instalare());
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `# Ce a verificat asistentul personal prin conectori, la instalare (§22): un rând pe pas, cu data.\n# Scris de instaleaza.js noteaza; nu se editează de mână.\n${ids.map(rand).join('\n')}\n`);
  return toate[pas];
}

// ---------- Procesele gata făcute ale asistentului (§8) ----------

// Lista din care alege omul („Alege prima rutină”; până pe 10 dec., „Alege ce face <Personaj> singur(ă)”). Șabloanele, în `sabloane/procese/`.
// 26 nov. (hotărârea lui Liviu): dimineața adună tot și propune taskurile, cât omul are ziua în față; seara e privirea
// înapoi. 10 dec. (hotărârea lui Liviu, §19, 123): fără unelte „dacă există”, deci dimineața cere doar emailul și
// calendarul, iar grupurile de WhatsApp au rutina lor, pe calculator, pusă odată cu dimineața la cine are WhatsApp legat.
const PROCESE_ASISTENT = [
  { id: 'dimineata', titlu: 'Dimineața', ce: 'tot ce a venit (emailul, agenda și, cu WhatsApp legat, rezumatul WhatsApp-ului), cu taskurile propuse, fiecare cu locul ei, în fiecare dimineață, între 7 și 9; lunea, tot de vineri încoace și săptămâna; în weekend, doar ce nu poate aștepta' },
  { id: 'seara', titlu: 'Seara', ce: 'rezumatul zilei (ce ai închis, ce ai trimis, ce a rămas deschis), în zilele lucrătoare, între 19 și 21; vinerea, al săptămânii' },
  { id: 'grupuri-whatsapp', titlu: 'Rezumatul WhatsApp-ului', ce: 'grupurile, conversațiile în doi și ce ți-ai notat în conversația cu tine, citite pe acest calculator seara, între 18 și 19, pentru pagina serii și a dimineții; vine singur cu dimineața, la cine are WhatsApp legat', cereWhatsapp: true },
  // 10 dec. (hotărârea lui Liviu, §19, 135): Gmail-ul secundar, ca grupurile, în rutina lui, pe calculator
  { id: 'email-secundar', titlu: 'Emailul secundar', ce: 'Gmail-ul secundar, citit pe acest calculator seara, între 18 și 19, pentru pagina serii și a dimineții; vine singur cu dimineața, la cine are Gmail-ul secundar legat', cereGmailSecundar: true },
];
// Rutinele care vin odată cu dimineața, la cine are conectorul lor legat pe acest calculator (10 dec.; §19, 123, 135),
// cu ce i se spune omului despre fiecare. Rulează seara (hotărârea lui Liviu, 10 dec.: la 6:25 calculatorul e de obicei
// închis), iar pagina serii și cea a dimineții le iau rezumatul.
const VIN_CU_DIMINEATA = {
  'grupuri-whatsapp': { are: (personal, env) => cuWhatsappAsociat(personal, env), ce: 'grupurile de WhatsApp, citite pe acest calculator seara, pe la 18:25, pentru pagina serii și a dimineții' },
  'email-secundar': { are: (personal, env) => cuGmailSecundar(personal, env), ce: 'Gmail-ul secundar, citit pe acest calculator seara, pe la 18:25, pentru pagina serii și a dimineții' },
};

// Lista, cu ce se poate alege acum pe acest calculator.
function proceseDeAles(personal) {
  const wa = areWhatsapp(personal);
  const gs = !!gmailSecundar(personal);
  const puse = new Set(model.procese(personal).map((p) => p.id));
  const motiv = (p) => (p.cereWhatsapp && !wa ? 'cere WhatsApp legat pe acest calculator (conector.js instaleaza whatsapp)'
    : p.cereGmailSecundar && !gs ? 'cere Gmail-ul secundar legat pe acest calculator (instalare\\instaleaza-gmail-secundar.cmd)' : null);
  return PROCESE_ASISTENT.map((p) => ({ ...p, pus: puse.has(p.id), sePoate: !motiv(p), ...(motiv(p) ? { motiv: motiv(p) } : {}) }));
}

// Pune în locul personal procesul ales, cu asistentul ca rol și omul locului ca gazdă (`raport.instaleazaProcesul`).
// Un proces deja pus rămâne cum l-a lăsat omul (îl schimbă vorbind cu asistentul): nu se rescrie.
function alegeProces(personal, id, { env = process.env } = {}) {
  const p = proceseDeAles(personal).find((x) => x.id === id);
  if (!p) throw new Error(`„${id}” nu e în listă; sunt: ${PROCESE_ASISTENT.map((x) => x.id).join(', ')}.`);
  if (dateLoc(personal).fel !== 'personal') throw new Error('Procesele asistentului personal se pun doar în locul personal.');
  if (p.pus) return { id, pus: false, deja: true, fisiere: [] };
  if (!p.sePoate) throw new Error(`„${p.titlu}” ${p.motiv}.`);
  const fisiere = [...require('./raport').instaleazaProcesul(personal, id)];
  // cu dimineața, la cine are WhatsApp legat (pachetul și asocierea), și rezumatul grupurilor (10 dec.; raportul 146b,
  // 3); la cine are Gmail-ul secundar legat, și „Emailul secundar” (10 dec., §19, 135)
  const lista_ = id === 'dimineata' ? proceseDeAles(personal) : [];
  const cu = Object.entries(VIN_CU_DIMINEATA).filter(([x, v]) => lista_.some((p) => p.id === x && !p.pus && p.sePoate) && v.are(personal, env)).map(([x]) => x);
  for (const x of cu) fisiere.push(...require('./raport').instaleazaProcesul(personal, x));
  return { id, pus: true, deja: false, fisiere, ...(cu.length ? { cu } : {}) };
}

// Un proces „Urmărește pe internet” (27 nov., hotărârea lui Liviu): asistentul îl pune din chat când omul îi cere să
// verifice ceva pe internet la un interval („la două zile, vezi dacă…”), fără cod nou. Se pot pune oricâte, fiecare cu
// id-ul lui. Paza internetului (`conectori.problemeWeb`): activitatea are doar căutarea și site-urile din `surse`.
function urmareste(personal, { id, titlu, ce, cadenta = 'la-2-zile', ore = '9-12', surse = [] } = {}) {
  if (dateLoc(personal).fel !== 'personal') throw new Error('Procesele asistentului personal se pun doar în locul personal.');
  if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error('Spune un id: litere mici, cifre și cratimă (--id <id>).');
  if (!titlu || !ce) throw new Error('Spune titlul (--titlu "…") și ce urmărești (--ce "…").');
  if (!model.cadenta(cadenta)) throw new Error(`Cadența „${cadenta}” nu se citește: zilnic, saptamanal, lunar sau la-N-zile.`);
  if (!model.ore(ore)) throw new Error(`Orele „${ore}” nu se citesc: de pildă 9-12.`);
  const lista = [].concat(surse).flatMap((s) => String(s).split(',')).map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(Boolean);
  const rele = require('./conectori').problemeWeb(['citeste-web'], { citesteDinAfara: true, surse: lista });
  if (rele.length) throw new Error(rele.join('; '));
  const dir = path.join(personal, cale.dirProces(id));
  if (fs.existsSync(dir)) throw new Error(`Procesul „${id}” există deja (${cale.dirProces(id)}); îl schimbi în fișierele lui sau alegi alt id.`);
  const sablon = path.join(SABLOANE_PROCESE, 'urmareste-pe-internet');
  const valori = { id, titlu: titlu.replace(/"/g, '\''), ce: ce.trim().replace(/\s+/g, ' '), cadenta, ore, surse: lista.join(', '), rol: ASISTENT, gazda: String(membri(personal)[0] || 'organizatie') };
  const scrise = [];
  for (const rel of ['proces.md', 'activitati/urmareste.md']) {
    const tinta = path.join(dir, rel);
    fs.mkdirSync(path.dirname(tinta), { recursive: true });
    fs.writeFileSync(tinta, fs.readFileSync(path.join(sablon, rel), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in valori ? valori[k] : m)));
    scrise.push(`${cale.dirProces(id)}/${rel}`);
  }
  return { id, fisiere: scrise, surse: lista };
}

// ---------- Procesele asistentului, aduse la zi ----------

// Un proces pus rămâne al omului, dar procedura lui e text al programului: cât omul (prin asistent) n-a schimbat-o,
// aducerea la zi o înlocuiește cu cea de acum. Se recunoaște după amprenta fiecărei forme de dinainte a șablonului
// (sha256, fără \r, cu rândul `rol:` scris `rol: {{rol}}`), luată din Git. Din `proces.md` rămân ale omului starea,
// orele și gazda; restul vine din șablon. O procedură schimbată de om nu se atinge: se spune într-un rând.
const PROCEDURI_VECHI = {
  dimineata: ['d6cd3a3c09d1b704b628395b8cb5ee7e82c06d4c8023b98f0c035acd37d2a3d8', 'fd8a12fbfd42e00ac15baeba6ee200f4c110293a01ea3aa85ab999291d4b866d',
    '69cdd3082e2762aeddcef7154beebc0bc741e54e4115708e55f163806c498eca', '2df2c633ac46da40eb52034245c4147b87f9cd0dfced5876c3406864aed4935c',
    '2bf90994f95bc6574be8e8f71a74b954a8d934c207188bb64727f2e6a6de8577', 'd157bc3ed6c0146ddf2f9a2a42ef4e6ca2991a261a115ff105bb734d9b048fdc',
    '01a379fed82cd86d928fd2430412185bd5cc30a6bf40206109815a46aaa24fa9',
    // 26 nov., dimineața care adună tot (8851b65), înainte să deschidă pozele din grupuri
    '0fa238dfb13c97eef18dfc2a7ec8eaee05194b6550366b1d56347edfc0d4ca48',
    // 1 dec., înainte ca alegerile omului la propuneri să vină în textul rulării (lucrul pregătit, raportul 105)
    '247e9887ab2428eee638217ed350a181a146839f783443556bbe228c358fd91d',
    // 7 dec., înainte de al doilea cont Gmail (§19, 99)
    'e39cba5746d57595056651a1fa6ffaf11f102364688a01ea8e7d772b1b268fc5',
    // 7 dec., cu al doilea cont Gmail sub numele de dinainte de „Gmail secundar”
    '8f05cfb2ae17d039af7ecace1bb8c83a7c4a6dbac9ce7ebc9c36dbe7d92651ff',
    // 10 dec., înainte să se despartă grupurile de WhatsApp (`unelte_daca_exista` retras, §19, 123)
    'de26e51084a9fdf087750f15e864885177665d9ffb0264a17de2ad37e4f1b971',
    // 10 dec., cu grupurile în rutina lor, înainte de excepția cloudului (din cloud, pe email; raportul 146c)
    '71ffeed98eaa59a4caadec13af1cc4ddf96d404b7ca81c8b4548d807621274fb',
    // 10 dec., cu excepția cloudului, înainte ca pagina să citească doar locul personal (§19, 128)
    '1d02b8642cf8a85dc08440e86fdd08cb422f62bbfe2a3315d8684875be12a652',
    // 10 dec., cu Gmail-ul secundar citit de pagină, înainte de rutina lui (§19, 135)
    '745d16269ef37e8f669bca40ffee378e6d24ae65b4404a99a8d88ab66be27aa9',
    // 17 dec., înainte de conversațiile în doi, de locul propunerilor și de propunerile care revin (§19, 147)
    'f5c518d134f5ccbe5a854478ad155e9989077bfe24c209081ebec0ae1ec8ccc5',
    // 19 dec., înainte de „pentru ce” la locul unei organizații (arhitectura cazului fără activități, punctul 6)
    'a31ca3cc93aad5f92d9d5fce49c409aa0fb6a126a0592d36d6331d9d74e647a1'],
  seara: ['ba2fe290c674cfa4469024610ea6f13a40dcd56ba9efd7fdcce169e4ebfb7a33', '3fd1e1b1de64c4e306cdecddf8259cbb2403254f2e0e2418f4686fadd1affe58',
    '8f814a03e02b76a903256d2eb07899f2cc9abcaa03785be1b73c2d5013df3f85', '3cce97d0426b1de45159f2f5246f72f928b97184ddec0f3b884c08b5f619be9e',
    '1723e648998598025370c96266bc72b827ef0e4b0e8cc59f8925f2e42fd8d2e2', 'c93304882b1b90d6361c6c87dff89570b4a0ab636e090c0ecb54ab21be784a78',
    // 7 dec., înainte de al doilea cont Gmail (§19, 99)
    'c6c7beae0fb3b81d06ccd044c01e9e82995bd98c6341214548188884f4649ad8',
    // 7 dec., cu al doilea cont Gmail sub numele de dinainte de „Gmail secundar”
    '8ff6036239bfb32f7e461d8f2991b49236436d5c9214dc9d0db6e214c9c403a6',
    // 10 dec., înainte de excepția cloudului (din cloud, pe email; raportul 146c)
    '02d3f21d7fdbaf14f66d9f62404d10c85bb061c751f03bb923c61a56d70b7644',
    // 10 dec., cu excepția cloudului, înainte ca rezumatul să citească doar locul personal (§19, 128)
    'cde7bc248e2dd1299dbd1dae4033ba372a482e0a5a214bdf61d6cb555e341827',
    // 10 dec., cu trimisele din Gmail-ul secundar, înainte ca acesta să aibă rutina lui (§19, 135)
    '793b9ae1a2a0a7ae3bbebaf1fb9f0237fa3683f511dcb187737e5c84eb178bf7',
    // 17 dec., doar cu grupurile de WhatsApp (§19, 147)
    '73bf6658f35c635d5198fc75a250809ab24e6442a746784c38409075452b7196',
    // 19 dec., înainte ca taskul mutat într-o organizație să se spună „mutat”, nu „anulat” (punctul 7)
    '82bc858d83cc61896871992f7d7146d46b425c10d816b4bead68bcd42c48bcc1'],
  // 10 dec., dimineața, între 6 și 7, înainte să se mute seara (hotărârea lui Liviu, 10 dec.); 17 dec., doar grupurile,
  // înainte de conversațiile în doi și de ce și-a notat omul (§19, 147)
  'grupuri-whatsapp': ['de1eea6ab25d71d4b21e950a61905febb1b581fa4d24793ac10e0d57479be4e4', 'd1537f2a8af94196880c9dc87f20a94e7dffe18b595d4dec510329460b185066'],
  // 10 dec. (raportul 146b, 16): fără forme vechi încă; intrarea e aici ca prima schimbare a șablonului să-și pună amprenta
  'email-secundar': [],
};
// Formele dimineții dinaintea rutinei „Emailul secundar” (10 dec., §19, 135): toate cele de până la ultima care citea
// ea Gmail-ul secundar. Doar la trecerea uneia din ele la forma nouă vine și rutina, la cine îl are legat; o formă
// pusă mai târziu în listă (de după despărțire) nu o mai aduce.
const PANA_LA_SECUNDAR = new Set(PROCEDURI_VECHI.dimineata.slice(0, PROCEDURI_VECHI.dimineata.indexOf('745d16269ef37e8f669bca40ffee378e6d24ae65b4404a99a8d88ab66be27aa9') + 1));
// Formele dimineții dinaintea rutinei grupurilor (10 dec.): pagina citea ea WhatsApp-ul. Doar la trecerea uneia din
// ele la forma nouă vine și „Rezumatul grupurilor” (raportul 146b, 3); amprentele de la 10 dec. cu grupurile despărțite
// nu sunt printre ele.
const GRUPURI_DESPARTITE = ['71ffeed98eaa59a4caadec13af1cc4ddf96d404b7ca81c8b4548d807621274fb', '1d02b8642cf8a85dc08440e86fdd08cb422f62bbfe2a3315d8684875be12a652',
  // 17 dec. (§19, 147): pagina lua deja rezumatul din fișier; trecerea ei nu aduce rutina
  'f5c518d134f5ccbe5a854478ad155e9989077bfe24c209081ebec0ae1ec8ccc5',
  // 19 dec. (punctul 6): la fel
  'a31ca3cc93aad5f92d9d5fce49c409aa0fb6a126a0592d36d6331d9d74e647a1'];
const DIMINEATA_CU_WHATSAPP = new Set(PROCEDURI_VECHI.dimineata.filter((a) => !GRUPURI_DESPARTITE.includes(a)));
// Formele de dinainte ale lui `proces.md` (raportul 146b, 5), cu amprenta fără ce păstrează programul de la om
// (`amprentaProces`). Altă formă e a omului: rutina nu se rescrie.
const PROCESE_VECHI = {
  // 19 nov., 22 nov., 26 nov.; 10 dec., înainte de excepția cloudului (din cloud, pe email; raportul 146c)
  dimineata: ['dcdc3891fffe32f755a31ca7a21218a6f00f6bd22f10792f4b6188a2e6a25720', '10066a671d51024d0bcf1511abfb1cd9a91a36e1e7e3b874b4c40e037958dfac',
    '769afe25e65d3af5a9596ff091b87668f9c356ee6a638a9057c656979254be54', 'f1e2f608b61f7ff6923c1200a91f2a420443871e5f829a5a1d446807593a136a',
    // 10 dec., cu excepția cloudului, înainte de lista „Alege prima rutină” (raportul 151c, 8)
    '948a2aa7fe218c7593e35ecdc0dcab8d123a6bda7774d42a0e452cb8c6bfc2ff',
    // 17 dec., cu „rezumatul grupurilor”, înainte de rezumatul WhatsApp-ului (§19, 147)
    '85084caac9c68d9e28a3488ffaf256ece1a0039ed1e0808840081f9ca8c99657'],
  // 19 nov., 22 nov., 26 nov. (până la 10 dec., înainte de excepția cloudului; raportul 151c, 12)
  seara: ['9aeda1f22f6d61476a88f88d0a078953cc1420956c6013e9109f0b5f9f2d3207', 'e03a4b62163226830bf19162e560df0315a0c2a1e4463843ca027bc20ebaf634',
    '973896bdabeb977cbe1885688ae9e2fdcf93eb9105bbb7fca4e6da1a16864b23'],
  // 10 dec., dimineața, între 6 și 7, înainte să se mute seara (hotărârea lui Liviu, 10 dec.)
  // 17 dec., „Rezumatul grupurilor”, înainte de conversațiile în doi (§19, 147)
  'grupuri-whatsapp': ['02784ef3d38864ea7ad287aa1b4a975ef79088fdb502d75a2d76ef38671adb2b', '8c84019cfa48693add424e1f0ea34d27c8f0f0b97552dc50750b73ce724cf010'],
  'email-secundar': [],
};
// Orele de dinainte ale unei rutine, puse de program, nu de om (10 dec.: rezumatul grupurilor, mutat seara). La
// aducerea la zi, orele omului rămân, afară de cele de aici: neatinse, iau orele șablonului; schimbate de om, rămân.
const ORE_VECHI = { 'grupuri-whatsapp': ['6-7'] };
const SABLOANE_PROCESE = path.join(PROGRAM, 'sabloane', 'procese');
const amprenta = (text) => require('crypto').createHash('sha256').update(String(text).replace(/\r/g, '').replace(/^rol: .*$/m, 'rol: {{rol}}')).digest('hex');
const randul = (text, re) => { const m = re.exec(String(text).replace(/\r/g, '')); return m ? m[0] : null; };
// `proces.md` fără ce păstrează programul de la om la aducerea la zi: starea, gazda, orele, data apariției și lista
// activităților (cele puse de om în plus rămân). Restul (titlul, rezultatul, cadența, fereastra, modelul, corpul) e al
// formei; schimbat, e al omului (raportul 146b, 5).
const PASTRATE = [/^stare: /, /^gazda: /, /^ {2}ore: /, /^creat_la: /, /^activitati: /];
const amprentaProces = (text) => require('crypto').createHash('sha256').update(String(text).replace(/\r/g, '').split('\n')
  .filter((l) => !PASTRATE.some((re) => re.test(l))).join('\n')).digest('hex');
// Are WhatsApp, pentru rutina grupurilor (raportul 146b, 3): pachetul instalat și asocierea pe acest calculator, citită
// din fișierul componentei, fără să pornească nimic (`starea-legaturilor.asociereaWhatsapp`).
const cuWhatsappAsociat = (personal, env = process.env) => areWhatsapp(personal) && asociereaWhatsapp(env).asociat;

// → [{ id, fel: 'adus' | 'schimbat', fisiere? }]; doar procesele care au fost de adus sau au rămas ale omului.
function proceseleLaZi(personal, { env = process.env } = {}) {
  if (dateLoc(personal).fel !== 'personal') return [];
  const r = [];
  let grupuriCuDimineata = false;
  let secundarCuDimineata = false;
  for (const { id } of PROCESE_ASISTENT) {
    const dirLoc = path.join(personal, cale.dirProces(id));
    const dirSablon = path.join(SABLOANE_PROCESE, id);
    const fp = path.join(dirLoc, 'proces.md');
    if (!fs.existsSync(fp) || !fs.existsSync(dirSablon)) continue;
    const activitati = fs.readdirSync(path.join(dirSablon, 'activitati')).filter((f) => f.endsWith('.md'));
    const deAdus = [];
    const cuWhatsapp = [];
    const cuSecundar = [];
    let schimbat = false;
    let faraConversatii = false;
    for (const f of activitati) {
      const tinta = path.join(dirLoc, 'activitati', f);
      const nou = fs.readFileSync(path.join(dirSablon, 'activitati', f), 'utf8');
      let vechi = null;
      try { vechi = fs.readFileSync(tinta, 'utf8'); } catch { /* lipsește */ }
      if (vechi === null) continue;
      const a = amprenta(vechi);
      if (a === amprenta(nou)) continue;
      if ((PROCEDURI_VECHI[id] || []).includes(a)) {
        deAdus.push(f);
        if (id === 'dimineata' && DIMINEATA_CU_WHATSAPP.has(a) && /whatsapp/i.test(vechi)) cuWhatsapp.push(f);
        if (id === 'dimineata' && PANA_LA_SECUNDAR.has(a)) cuSecundar.push(f);
        // toate formele de dinainte de 17 dec. citeau doar grupurile (§19, 147): omul află ce citește acum și cum scoate una
        if (id === 'grupuri-whatsapp') faraConversatii = true;
      } else schimbat = true;
    }
    // proces.md: schimbat de om în altceva decât ce păstrează programul (raportul 146b, 5) e tot al omului
    const vechi = fs.readFileSync(fp, 'utf8');
    const aP = amprentaProces(vechi);
    const deAdusProces = aP !== amprentaProces(fs.readFileSync(path.join(dirSablon, 'proces.md'), 'utf8'));
    const procesSchimbat = deAdusProces && !(PROCESE_VECHI[id] || []).includes(aP);
    // schimbată de om: nu se rescrie. Dacă mai are câmpul retras pe 10 dec. (§19, 123), asistentul îi propune schimbarea
    if (schimbat || procesSchimbat) {
      const cuRetras = activitati.filter((f) => { try { return /^unelte_daca_exista:/m.test(fs.readFileSync(path.join(dirLoc, 'activitati', f), 'utf8')); } catch { return false; } });
      // pomenește Gmail-ul secundar (forma de dinainte de 10 dec., §19, 135), fără rutina lui, cu el legat
      const secundar = ['dimineata', 'seara'].includes(id) && !fs.existsSync(path.join(personal, cale.dirProces('email-secundar'), 'proces.md')) && activitati
        .some((f) => { try { return /gmail-secundar/.test(fs.readFileSync(path.join(dirLoc, 'activitati', f), 'utf8')); } catch { return false; } }) && cuGmailSecundar(personal, env);
      r.push({ id, fel: 'schimbat', ...(schimbat ? {} : { doarProcesul: true }), ...(cuRetras.length ? { retras: cuRetras.map((f) => `activitate:${id}/${f.replace(/\.md$/, '')}`) } : {}), ...(secundar ? { secundar: true } : {}) });
      continue;
    }
    if (!deAdus.length && !deAdusProces) continue;
    // proces.md: șablonul de acum, cu starea, orele și gazda omului
    const rolDin = deAdus[0] || activitati.find((f) => fs.existsSync(path.join(dirLoc, 'activitati', f)));
    let rol = ASISTENT;
    try { rol = String((frontmatter(fs.readFileSync(path.join(dirLoc, 'activitati', rolDin), 'utf8')).date || {}).rol || ASISTENT); } catch { rol = ASISTENT; }
    let text = fs.readFileSync(path.join(dirSablon, 'proces.md'), 'utf8').replace(/\r/g, '');
    const orePuse = (v) => (ORE_VECHI[id] || []).includes(v.replace(/^ {2}ore: /, '').trim());
    for (const re of [/^stare: .*$/m, /^gazda: .*$/m, /^ {2}ore: .*$/m]) { const v = randul(vechi, re); if (v && !(re.source.includes('ore') && orePuse(v))) text = text.replace(re, v); }
    text = text.replace(/\{\{rol\}\}/g, rol).replace(/\{\{gazda\}\}/g, String(membri(personal)[0] || 'organizatie'));
    // activitățile puse de om în plus (de pildă „Spune-mi pe Slack”, §19, 125) rămân, după cele ale șablonului
    const lista_ = (t) => { const m = /^activitati: \[(.*)\]$/m.exec(t); return m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : null; };
    const dinSablon = lista_(text);
    const ale = (lista_(vechi.replace(/\r/g, '')) || []).filter((x) => dinSablon && !dinSablon.includes(x) && fs.existsSync(path.join(dirLoc, 'activitati', `${x}.md`)));
    if (ale.length) text = text.replace(/^activitati: \[.*\]$/m, `activitati: [${[...dinSablon, ...ale].join(', ')}]`);
    // data apariției procesului (ceasul în cloud, §8a punctul 12) rămâne cea de la prima lui venire
    const aparitia = randul(vechi, /^creat_la: .*$/m);
    if (aparitia) text = require('./pachet-rol').puneCheie(text, 'creat_la', aparitia.slice('creat_la: '.length));
    const scrise = [];
    fs.writeFileSync(fp, text);
    scrise.push(`${cale.dirProces(id)}/proces.md`);
    for (const f of deAdus) {
      fs.writeFileSync(path.join(dirLoc, 'activitati', f), fs.readFileSync(path.join(dirSablon, 'activitati', f), 'utf8').replace(/\{\{rol\}\}/g, rol));
      scrise.push(`${cale.dirProces(id)}/activitati/${f}`);
    }
    r.push({ id, fel: 'adus', fisiere: scrise, ...(faraConversatii ? { conversatii: true } : {}) });
    if (cuWhatsapp.length) grupuriCuDimineata = true;
    if (cuSecundar.length) secundarCuDimineata = true;
  }
  // 10 dec. (§19, 123): rezumatul grupurilor e partea de WhatsApp a dimineții. Vine pe acest drum o singură dată: când
  // o pagină neatinsă, care citea ea WhatsApp-ul, trece la forma nouă, și doar cu WhatsApp asociat. La o pornire
  // obișnuită nu se pune: o dimineață deja nouă fără rutina grupurilor e alegerea omului (raportul 146b, 3).
  // La fel, „Emailul secundar” (10 dec., §19, 135): o singură dată, când o pagină neatinsă de dinaintea lui trece la
  // forma nouă, și doar cu Gmail-ul secundar legat; șters de om, nu revine.
  const are = (id) => fs.existsSync(path.join(personal, cale.dirProces(id), 'proces.md'));
  const vin = { 'grupuri-whatsapp': grupuriCuDimineata, 'email-secundar': secundarCuDimineata };
  for (const [id, v] of Object.entries(VIN_CU_DIMINEATA)) {
    if (vin[id] && !are(id) && v.are(personal, env)) r.push({ id, fel: 'pus', fisiere: [...require('./raport').instaleazaProcesul(personal, id)] });
  }
  return r;
}

// Aducerea la zi, cu commitul ei în Git-ul locului (doar fișierele proceselor). → rândul pentru om, sau null.
function aduProceseleLaZi(personal, { env = process.env } = {}) {
  const r = proceseleLaZi(personal, { env });
  if (!r.length) return null;
  const titlu = (id) => (PROCESE_ASISTENT.find((x) => x.id === id) || {}).titlu || id;
  const puse = r.filter((x) => x.fel === 'pus');
  const aduse = r.filter((x) => x.fel === 'adus' || x.fel === 'pus');
  const ramase = r.filter((x) => x.fel === 'schimbat');
  let salvat = '';
  if (aduse.length && fs.existsSync(path.join(personal, '.git'))) {
    const fis = aduse.flatMap((x) => x.fisiere);
    const git = (args) => spawnSync('git', args, { cwd: personal, env, encoding: 'utf8', windowsHide: true, timeout: 30000 });
    git(['add', '--', ...fis]);
    const c = git(['commit', '-q', '-m', `Procesele asistentului personal, aduse la zi din program (${aduse.map((x) => x.id).join(', ')})`, '--', ...fis]);
    if (c.status !== 0) salvat = ` Schimbarea n-a putut fi salvată în Git: ${String(c.stderr || c.stdout).trim().slice(0, 200)}`;
  }
  const parti = [];
  // 17 dec. (§19, 147): rezumatul care citea doar grupurile citește acum și conversațiile în doi; omul află și cum scoate una
  const conv = aduse.some((x) => x.conversatii);
  const mici = aduse.filter((x) => x.fel === 'adus' && Object.hasOwn(VIN_CU_DIMINEATA, x.id));
  const doarAduse = aduse.filter((x) => x.fel === 'adus' && !Object.hasOwn(VIN_CU_DIMINEATA, x.id));
  // 10 dec. (hotărârea lui Liviu): rutinele mici de pe calculator rulează seara; ora pusă de program se mută, a omului rămâne
  if (mici.length) parti.push(`${mici.map((x) => `„${titlu(x.id)}”`).join(' și ')} ${mici.length > 1 ? 'sunt aduse' : 'e adusă'} la forma nouă: rulează seara, între 18 și 19, cât e calculatorul deschis (o oră schimbată de om rămâne a lui), iar pagina serii și cea a dimineții iau rezumatul de acolo.${conv || doarAduse.length || puse.length ? '' : salvat}`);
  if (conv) parti.push(`Pe lângă grupuri, „${titlu('grupuri-whatsapp')}” citește acum conversațiile în doi și ce și-a notat omul în conversația cu el însuși, iar dimineața îi propune ce și-a notat. Spune-i omului într-un rând; o conversație pe care nu vrea s-o citești trece la „Nu se citesc”, în \`cunoastere/profil/whatsapp.md\`.${doarAduse.length || puse.length ? '' : salvat}`);
  if (doarAduse.length) parti.push(`${doarAduse.map((x) => `„${titlu(x.id)}”`).join(' și ')} ${doarAduse.length > 1 ? 'sunt aduse' : 'e adusă'} la forma nouă: dimineața adună tot și propune taskurile, iar seara rezumă ziua; orele și starea au rămas cum le-a lăsat omul.${puse.length ? '' : salvat}`);
  const DESPRE = { 'grupuri-whatsapp': 'WhatsApp-ul are', 'email-secundar': 'Gmail-ul secundar are' };
  puse.forEach((x, i) => parti.push(`${DESPRE[x.id]} acum rutina lui, „${titlu(x.id)}”: rulează pe acest calculator seara, între 18 și 19, iar pagina serii și cea a dimineții îl iau de acolo.${i === puse.length - 1 ? salvat : ''}`));
  // procedura (activitatea) sau descrierea rutinei (`proces.md`: cadența, fereastra, modelul, titlul, textul), schimbate
  // de om: nu se rescriu, iar asistentul îi propune omului forma nouă, ca la procedură (raportul 146b, 5)
  const ceE = (x) => (x.doarProcesul ? 'rutina (cadența, fereastra, modelul, titlul sau descrierea)' : 'procedura');
  for (const fel of [false, true]) {
    const ale = ramase.filter((x) => !!x.doarProcesul === fel);
    if (ale.length) parti.push(`${ale.map((x) => `„${titlu(x.id)}”`).join(' și ')} ${ale.length > 1 ? 'au' : 'are'} ${ceE(ale[0])} schimbată de om, deci n-${ale.length > 1 ? 'au' : 'a'} fost ${ale.length > 1 ? 'aduse' : 'adusă'} la forma nouă; forma nouă e în programul de acum, în \`sabloane/procese/\`. Dacă omul vrea ce e nou în ea, i-o propui, fără să-i pierzi schimbarea.`);
  }
  // pe drumul propunerilor de schimbare (24 nov.): o observație despre pas, pe care omul o închide cu „Schimbă așa”
  const retrase = ramase.flatMap((x) => x.retras || []);
  if (retrase.length) parti.push(`Procedura omului mai are \`unelte_daca_exista\`, retras pe 10 dec.: WhatsApp-ul nu se mai dă rulării. Dacă nu e deja o propunere deschisă despre ${retrase.length > 1 ? 'ele' : 'el'}, fă-i omului o propunere de schimbare (\`jurnal.js adauga\` cu \`despre: ${retrase.join('` și `despre: ')}\`): WhatsApp-ul în rutina lui, „${titlu('grupuri-whatsapp')}”, iar pagina le ia din fișier, ca în forma nouă.`);
  // o pagină schimbată de om care citea Gmail-ul secundar cu `citeste-email` (10 dec., §19, 135): acum citește doar
  // Gmail-ul de lucru; asistentul îi propune omului rutina lui, fără să-i atingă pagina
  if (ramase.some((x) => x.secundar)) parti.push(`Procedura omului pomenește Gmail-ul secundar, dar \`citeste-email\` e din 10 dec. doar Gmail-ul de lucru, deci pagina nu-l mai citește. Spune-i omului într-un rând și propune-i rutina „${titlu('email-secundar')}” (\`instaleaza.js alege email-secundar\`), iar pagina o ia din fișier, ca în forma nouă.`);
  return parti.join(' ');
}

// Pasul „dacă vrei” pe care omul a spus că nu-l vrea (urma lui începe cu „nu-l vrei”).
const nuVrea = (p) => p.optional && p.stare !== 'facut' && String(p.urma || '').startsWith(NU_VREA);

// Verificarea, ca text pentru om: pașii cu bifă și, la primul rămas, „ce faci acum” întreg. Cu nivelul complet, un pas
// „dacă vrei” rămas se spune ca alegere („Dacă vrei: …”), nu ca ceva ce lipsește (proba 122, pasul 12); unul pe care
// omul nu-l vrea nu se mai spune.
function text(v) {
  const tinute = v.pasi.filter((p) => !p.optional);
  const facute = tinute.filter((p) => p.stare === 'facut').length;
  const primul = v.pasi.find((p) => p.stare === 'de_facut' && !p.optional) || v.pasi.find((p) => p.stare === 'de_facut' && !nuVrea(p));
  const randuri = v.pasi.map((p) => `  ${p.stare === 'facut' ? '[x]' : '[ ]'} ${p.titlu}${p.optional ? ' (dacă vrei)' : ''}${p.stare === 'facut' || nuVrea(p) ? ` · ${p.urma}` : ''}`);
  const org = v.organizatie ? `Organizația „${v.organizatie.nume}”${v.rol === 'coleg' ? ' (pașii tăi, de coleg)' : ''}` : null;
  const cap = v.complet ? `${org ? `${org}: n` : 'N'}ivelul ${v.nivel}, complet.` : `${org ? `${org}, instalarea` : 'Instalarea'}, nivelul ${v.nivel}: ${facute} din ${tinute.length} pași.`;
  const ales = primul && primul.optional;
  const cum = (c) => { const t = String(c || '').replace(/^Dacă vrei[:;]\s*/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  const acum = !primul ? '' : ales ? `\n\nDacă vrei: ${primul.titlu}.\n${cum(primul.cum)}` : `\n\nCe faci acum: ${primul.titlu}.\n${primul.cum}`;
  return `${cap}\n${randuri.join('\n')}${acum}\n`;
}

module.exports = {
  verificare, noteaza, text, programul, note, deLaAsistent, NU_VREA, dataScurta, areWhatsapp, proceseleAsistentului,
  proceseDeAles, alegeProces, VIN_CU_DIMINEATA, urmareste, copiaMemoriei, leagaCopia, PROCESE_ASISTENT, NIVELURI, NODE_MINIM, proceseleLaZi, aduProceseleLaZi,
  // nivelul 2
  leagaCopiaOrganizatiei, verificareOrganizatii, organizatiile, omulPersonal, membriiOrganizatiei, ultimeleCommituri, primulProces, pachetulDeSistem,
  PACHET_SISTEM, ADRESA, CU_CONT, faraParola,
};
