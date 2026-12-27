'use strict';
// Al doilea agent personal al omului, coach-ul (14 dec.; docs/arhitectura-coach-obiective.md, punctele 9 și 11), pe un
// loc personal inventat: Ilinca Marin, asistenta Ada, coach-ul Deanna. Contractul 1.24 (`om.agentiPersonali`), discuția
// pornită din pagină cu numele agentului în față (ajunge în memoria lui) și semnătura lui la taskuri și proiecte.
const temp = require('./temp');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const RADACINA = path.join(__dirname, '..');
const acasa = temp('fos-acasa-');
process.env.FOUNDEROS_CLAUDE_HOME = acasa;

const C = require('../nucleu/contract');
const forma = require('../contract/verifica');
const S = require('../nucleu/sesiune-interfata');
const conv = require('../nucleu/conversatii');
const { autorPersonal } = require('../nucleu/om');

const FISA_COACH = (stare = '') => `---\nid: personal-coach\npersonaj: "Deanna"\nvoce: "calmă"\nfunctie: "Coach personal"\nse_ocupa_de: "ariile vieții și obiectivele"\ntitular: ilinca\nonboarding: de-facut\n${stare}---\n\n# Coach personal\n`;

function locIlinca(stareCoach = '') {
  // fiecare loc personal cu agenții lui de utilizator, într-un folder temporar (niciodată în ~/.claude)
  process.env.FOUNDEROS_CLAUDE_HOME = temp('fos-acasa-');
  const personal = path.join(temp('fos-coach-'), 'personal');
  require('../loc-nou').locNou({ cale: personal, nume: 'Ilinca Marin', fel: 'personal', om: 'ilinca', numeOm: 'Ilinca Marin', asistent: 'Ada' });
  fs.mkdirSync(path.join(personal, 'roluri', 'personal-coach'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'roluri', 'personal-coach', 'fisa.md'), FISA_COACH(stareCoach));
  return personal;
}

test('1.24: `om.agentiPersonali` are asistentul personal întâi, apoi coach-ul pornit; unul pregătit nu apare', () => {
  const personal = locIlinca();
  const s = C.instantaneu(personal, { om: 'ilinca' });
  assert.deepStrictEqual(forma.verificaInstantaneu(s), []);
  assert.deepStrictEqual(s.om.agentiPersonali.map((a) => [a.rol, a.personaj, a.functie]), [['personal-asistent', 'Ada', 'Asistent personal'], ['personal-coach', 'Deanna', 'Coach personal']]);
  assert.deepStrictEqual(s.om.agentiPersonali[0], s.om.agentPersonal, 'asistentul personal, același obiect ca `agentPersonal`');
  assert.strictEqual(s.om.agentPersonal.rol, 'personal-asistent', '`agentPersonal` rămâne asistentul personal');
  const pregatit = locIlinca('stare: pregatit\n');
  assert.deepStrictEqual(C.instantaneu(pregatit, { om: 'ilinca' }).om.agentiPersonali.map((a) => a.rol), ['personal-asistent']);
  // un rol care nu e personal, în listă: contractul îl refuză
  const strica = JSON.parse(JSON.stringify(s));
  strica.om.agentiPersonali.push({ rol: 'vanzari', personaj: 'Uhura', functie: 'Vânzări', imagine: null });
  assert.ok(forma.verificaInstantaneu(strica).some((x) => /agentiPersonali\[2\]: rolul „vanzari”/.test(x)));
});

test('discuția din pagină cu coach-ul: numele lui în fața primului mesaj, deci responsabilul discuției e coach-ul', () => {
  const personal = locIlinca();
  const s = C.instantaneu(personal, { om: 'ilinca' });
  assert.strictEqual(S.numeleAgentuluiPersonal(s, 'personal-coach'), 'Deanna');
  assert.strictEqual(S.numeleAgentuluiPersonal(s, 'personal-asistent'), 'Ada');
  assert.strictEqual(S.numeleAgentuluiPersonal(s, 'vanzari'), null, 'un rol al organizației nu primește nume în față');
  assert.strictEqual(S.numeleAgentuluiPersonal(s, null), null);
  // fără `agentiPersonali` (un instantaneu mai vechi), numele vine din rolul din instantaneu
  assert.strictEqual(S.numeleAgentuluiPersonal({ ...s, om: { ...s.om, agentiPersonali: undefined } }, 'personal-coach'), 'Deanna');
  const om = { id: 'ilinca', nume: 'Ilinca Marin' };
  const element = { tip: 'rol', titlu: 'Deanna', cheie: 'rol:personal-coach' };
  const t = S.textSesiune({ om, element, text: 'hai să începem', numit: 'Deanna' });
  assert.match(t, /^Deanna, te cheamă Ilinca Marin \(om:ilinca\) din interfața founderOS, pe rolul „Deanna”/);
  assert.match(S.textSesiune({ om, element, text: '' }), /^Te cheamă Ilinca Marin \(om:ilinca\)/, 'fără nume, ca înainte');
  // transcrierea: responsabilul e coach-ul, nu asistentul (somnul dă discuția memoriei lui)
  const info = { sesiune: 's-1', inceput: '2026-12-14T10:00:00.000Z', sfarsit: '2026-12-14T10:05:00.000Z', cwd: personal, modele: [], titlu: 'Hai să începem', agentSesiune: null };
  const mesaje = [{ rol: 'om', text: t, t: info.inceput }, { rol: 'model', text: 'Bun venit. Începem cu Miza.', t: info.sfarsit }];
  const md = conv.text({ info, mesaje }, { loc: personal, om: 'om:ilinca', numeOm: 'Ilinca Marin', sursa: 'pagina', roluri: conv.roluriChemabile(personal) });
  assert.match(md, /^responsabil_id: personal-coach$/m);
});

test('semnătura coach-ului: aceeași funcție la taskuri și la proiecte; asistentul personal rămâne `asistent:<om>`', () => {
  const personal = locIlinca();
  assert.deepStrictEqual(autorPersonal(personal, 'rol:personal-coach', 'ilinca'), { de: 'rol:personal-coach', semnatura: 'Deanna' });
  const a = autorPersonal(personal, 'rol:personal-asistent', 'ilinca');
  assert.strictEqual(a.de, 'asistent:ilinca');
  assert.match(a.semnatura, /^Ada\b/, 'semnătura din fișa asistentului personal');
  assert.deepStrictEqual(autorPersonal(personal, 'om:ilinca', 'ilinca'), { de: 'om:ilinca' });
  assert.deepStrictEqual(autorPersonal(personal, 'rol:personal-lipsa', 'ilinca'), { de: 'rol:personal-lipsa', semnatura: null }, 'fără fișă, fără semnătură');
  // proiect.js, din chat: coach-ul pregătește un proiect sub numele lui; pornirea rămâne a omului
  const env = { ...process.env, FOUNDEROS_OM: 'ilinca', CLAUDECODE: '' };
  const pr = (...a) => spawnSync(process.execPath, [path.join(RADACINA, 'proiect.js'), ...a, '--loc', personal], { encoding: 'utf8', env });
  const r = pr('creeaza', JSON.stringify({ titlu: 'Alerg 10 km până la 31 martie', responsabil: 'om:ilinca', de: 'rol:personal-coach' }));
  assert.strictEqual(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  const fisier = fs.readFileSync(path.join(personal, 'crestere', 'proiecte', j.id, 'proiect.md'), 'utf8');
  assert.match(fisier, /^creat_de: "rol:personal-coach"$/m);
  assert.match(fisier, /^pregatit:\n {2}de: "rol:personal-coach"$/m);
  assert.match(fisier, /^stare: propus$/m, 'pregătit, de pornit de om');
  // în locul personal, actorul coach-ului are numele lui, deci pagina îl arată „Deanna”
  assert.strictEqual(C.instantaneu(personal, { om: 'ilinca' }).actori.find((x) => x.ref === 'rol:personal-coach').nume, 'Deanna');
});

// Raportul 169, C15 (hotărârea arhitectului, 14 dec.): Ada a schimbat ea obiectivul unei arii a Deannei. Fiecare agent
// personal află din textul lui generat de ceilalți agenți personali porniți ai omului și trimite la ei; simetric.
test('asistentul personal generat: paragraful despre ceilalți asistenți ai omului, simetric; fără ei, textul de dinainte', () => {
  const G = require('../adaptoare/claude/genereaza');
  const { citesteRoluri } = require('../nucleu/harta');
  const personal = locIlinca();
  G.genereaza(personal);
  const ada = fs.readFileSync(path.join(process.env.FOUNDEROS_CLAUDE_HOME, 'agents', 'personal-asistent.md'), 'utf8');
  const deanna = fs.readFileSync(path.join(process.env.FOUNDEROS_CLAUDE_HOME, 'agents', 'personal-coach.md'), 'utf8');
  assert.match(ada, /Omul mai are: Deanna \(Coach personal\), care se ocupă de ariile vieții și obiectivele\. Ce ține de Deanna nu conduci și nu schimbi tu: la întrebări răspunzi din ce e scris; când omul vrea să schimbe ceva acolo, spui într-un rând că de asta se ocupă Deanna și îi dai primul mesaj al unei discuții noi, gata de trimis\./);
  assert.match(deanna, /Omul mai are: Ada \(Asistent personal\)/, 'și coach-ul află de asistent');
  assert.doesNotMatch(ada, /Omul mai are: Ada/, 'nu despre el însuși');
  // fără alt agent personal pornit (coach-ul pregătit): paragraful lipsește, textul e întocmai cel fără al doilea argument
  const singur = locIlinca('stare: pregatit\n');
  const roluri = citesteRoluri(singur);
  const asist = roluri.find((r) => r.id === 'personal-asistent');
  const pornite = roluri.filter((r) => !r.pregatit && !r.faraAgent && r.id.startsWith('personal-'));
  assert.strictEqual(G.textAgentPersonal(asist, singur, 'Ilinca Marin', pornite), G.textAgentPersonal(asist, singur, 'Ilinca Marin'));
  assert.doesNotMatch(G.textAgentPersonal(asist, singur, 'Ilinca Marin', pornite), /Omul mai are/);
  // un rol fără `se_ocupa_de`: doar numele și funcția
  const fara = { ...pornite[0], id: 'personal-altul', nume: 'Iris', functie: 'Contabil', seOcupaDe: '' };
  assert.match(G.textAgentPersonal(asist, singur, 'Ilinca Marin', [asist, fara]), /Omul mai are: Iris \(Contabil\)\. Ce ține de Iris/);
});
