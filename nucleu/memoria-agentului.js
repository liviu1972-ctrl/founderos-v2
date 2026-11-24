'use strict';
// Memoria unui agent, cum o vede omul în aplicație (docs/memoria-agentilor.md §9; §13, pagina agentului; contractul
// 1.12). Doar citire: pagina nu editează nimic din memorie. Două citiri:
//   - rezumatul, în instantaneu, la fiecare rol cu agent (`campuri.memorie`): câte note are pe fiecare parte, treapta
//     și marginile ei (din `trepte.js`), ce a adus ultimul somn, starea somnului locului și dacă memoria are copie;
//   - memoria întreagă, la cerere (`GET /server/memorie?rol=<id>`), când omul deschide pagina memoriei: nopțile cu
//     mișcări, pe de rost, temele, „Despre tine” (profilul omului, în locul personal) sau „Despre organizație”
//     (`organizatia.md`), cărțile și semnele; istoricul, abia când i se deschide rândul sau se caută în el
//     (`GET /server/memorie?rol=<id>&istoric=1&cauta=<cuvinte>`).
// Fiecare notă vine cu drumul ei, din notele somnului (`memorie/somn/<data>.md`): ce s-a întâmplat cu ea, noapte de
// noapte, din ce discuție vine (titlul și ziua, citite din capul fișierului conversației; fără fișier, ziua și atât) și
// vorbele omului, unde somnul le-a găsit. Nu se inventează nimic: un pas pe care programul nu-l ține nu apare.
//
//   stareaLocului(loc, { acum, rulari })            ce e la fel pentru toți agenții locului: mișcările, somnul, copia
//   rezumat(loc, rol, { treapta, personal, stare }) rezumatul unui agent, pentru contract
//   memoria(loc, rol, { treapta, personal, acum })  memoria întreagă (fără istoric)
//   istoricul(loc, rol, { cauta, acum })            notele din istoric, cele ieșite mai de curând întâi; cu căutare
//   pasul(m, { personal, discutia })                un pas din drumul unei note, pe limba omului
//   noptile(miscari, rol, gaseste)                  nopțile cu mișcări ale agentului, cele mai noi întâi
//   stareaSomnului(loc, { acum, rulari })           ultima noapte reușită și câte nopți au trecut fără somn
//   cautaPotriveste(text, cauta)                    căutarea din v1 (Puntea, `GET /memorie?q=`): fără diacritice,
//                                                   toate cuvintele (cel mult 8) trebuie să fie în text

const fs = require('fs');
const path = require('path');
const { cale, ziLocala } = require('./structura');
const note = require('./note');
const C = require('./caiet');
const T = require('./trepte');
const semne = require('./semne');

const somn = () => require('./somn');
const asezare = () => require('./somn-asezare');
const biblioteca = () => require('./biblioteca');

// Rulările reușite ale procesului somnului: și una „sarita · nimic nou” e un somn făcut (scenariul 9).
const SOMN_FACUT = ['reusita', 'recuperata', 'sarita'];
const PROCES_SOMN = 'consolidare';
// Cât arată „Învățat de curând”: ultimele nopți cu mișcări; ce e mai vechi stă în istoric și în notele somnului.
const NOPTI = 10;
// Istoricul se dă pe bucăți; căutarea ia cel mult atâtea cuvinte (ca în v1).
const ISTORIC_MAX = 200;
const CUVINTE_MAX = 8;
const ZI_MS = 24 * 3600 * 1000;

const VERB = { adaugă: 'adaugat', întărește: 'intarit', înlocuiește: 'inlocuit', înlocuită: 'inlocuita', urcă: 'urcat', coboară: 'coborat', retrage: 'retras', contopește: 'contopit', contopită: 'contopita' };
const PROV = (p) => note.cheiaProvenientei(p) || null;
const fara = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nrZi = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / ZI_MS);
const citeste = (abs) => { try { return fs.readFileSync(abs, 'utf8'); } catch { return null; } };

// ---------- Discuția din care vine o notă ----------

// Ziua locală a unei conversații, ca la somn (`ziuaConv`): din momentul de început, altfel din antet sau din cale.
function ziuaConversatiei(antet, rel) {
  const inc = String((antet && antet.inceput) || '');
  const t = /T\d{2}:\d{2}/.test(inc) ? new Date(inc) : null;
  if (t && !Number.isNaN(t.getTime())) return ziLocala(t);
  return (inc.match(/\d{4}-\d{2}-\d{2}/) || String(rel || '').match(/\d{4}-\d{2}-\d{2}/) || [null])[0];
}

// Capul unei conversații (`memorie/conversatii/…`): titlul, ziua și omul. Se citește doar începutul fișierului: o
// conversație poate fi mare, iar titlul stă sus. Fără fișier, ziua din numele lui și atât.
function discutia(loc, rel, cache = new Map()) {
  if (!rel) return null;
  if (cache.has(rel)) return cache.get(rel);
  let r = null;
  if (/^memorie\/conversatii\/[^\\:]+\.md$/.test(rel) && !rel.split('/').includes('..')) {
    let text = null;
    let fd = null;
    try {
      fd = fs.openSync(path.join(loc, rel), 'r');
      const b = Buffer.alloc(4096);
      text = b.subarray(0, fs.readSync(fd, b, 0, b.length, 0)).toString('utf8');
    } catch { text = null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch { /* închis */ } }
    if (text != null) {
      const c = require('./sursa-somnului').desparte(text);
      r = { titlu: c.titlu ? note.scurt(c.titlu, 90) : null, zi: ziuaConversatiei(c.antet, rel), om: c.antet.om ? String(c.antet.om) : null };
    } else r = { titlu: null, zi: ziuaConversatiei(null, rel), om: null };
  }
  cache.set(rel, r);
  return r;
}

// ---------- Drumul unei note ----------

// Un pas, pe limba omului, din mișcarea scrisă de somn (`unde` e textul programului din nota somnului).
function pasul(m, { personal = true, discutia: d = null } = {}) {
  const fel = VERB[m.miscare];
  if (!fel) return null;
  const u = String(m.unde || '');
  const tema = (/tema „([^”]+)”/.exec(u) || [])[1] || null;
  // 1.13: o pagină a cunoașterii locului (memoria organizației §7), scrisă de somnul organizației
  const pagina = (/pagina „([^”]+)”/.exec(u) || [])[1] || null;
  const tu = personal ? 'tine' : 'om';
  const inDiscutie = d && d.titlu ? `în discuția „${d.titlu}”` : null;
  let text;
  if (pagina && ['adaugat', 'inlocuit', 'retras'].includes(fel)) {
    if (fel === 'adaugat') text = /notele zilei/.test(u) ? `Scrisă pe loc, în notele zilei; somnul a pus-o pe pagina „${pagina}”.` : `Pusă pe pagina „${pagina}”${inDiscutie ? `, ${inDiscutie}` : ''}.`;
    else if (fel === 'inlocuit') text = `A luat locul unei note vechi, pe pagina „${pagina}”.`;
    else text = `Retrasă de pe pagina „${pagina}”; a trecut în istoricul cunoașterii.`;
  } else if (fel === 'adaugat') {
    if (/^în pe de rost/.test(u)) text = /răzgândit/.test(u) ? `Pusă pe de rost: ${personal ? 'te-ai răzgândit' : 'omul s-a răzgândit'}, iar ce spune omul ține de la prima.` : `Pusă pe de rost: o îndreptare de la ${tu} ține de la prima.`;
    else if (/^în preferințe/.test(u)) text = personal ? 'Adăugată la preferințele tale.' : 'Adăugată la preferințele omului.';
    else if (/^în profil/.test(u)) text = 'Adăugată în profil, la „Aflat în lucru”.';
    else if (/nota zilei/.test(u)) text = `Scrisă pe loc, în notele zilei; somnul a pus-o în tema „${tema}”.`;
    else if (/^în semne/.test(u)) text = 'Pusă între semne.';
    else text = tema ? `Adăugată în tema „${tema}”.` : 'Adăugată.';
  } else if (fel === 'intarit') {
    const n = (/×(\d+)/.exec(u) || [])[1];
    text = `Întărită${n ? `, a ${n}-a oară` : ''}${inDiscutie ? `: ${inDiscutie}` : ''}.${/nu mai e de reverificat/.test(u) ? ' Nu mai e de reverificat.' : ''}`;
  } else if (fel === 'urcat') {
    const n = (/a (\d+)-a întărire/.exec(u) || [])[1];
    text = /îndreptarea omului/.test(u) ? `Urcată pe de rost: o îndreptare de la ${tu} ține de la prima.` : n ? `Urcată pe de rost: verificată, la a ${n}-a întărire.` : 'Urcată pe de rost.';
  } else if (fel === 'coborat') {
    if (/^din pe de rost/.test(u)) text = tema ? `Coborâtă din pe de rost în tema „${tema}”: pe de rost era plin.` : 'Coborâtă din pe de rost în istoric: pe de rost era plin.';
    else text = `Ieșită în istoric: tema „${tema || '?'}” trecea de o pagină.`;
  } else if (fel === 'inlocuit') {
    if (/rescrisă de mână/.test(u)) text = 'Rescrisă de mână; a luat locul celei vechi.';
    else if (/^în pe de rost/.test(u)) text = `Pusă pe de rost, în locul celei vechi${/răzgândit/.test(u) ? `: ${personal ? 'te-ai răzgândit' : 'omul s-a răzgândit'}` : ''}.`;
    else text = tema ? `A luat locul unei note vechi, în tema „${tema}”.` : 'A luat locul unei note vechi.';
  }
  else if (fel === 'inlocuita') text = /rescrisă de mână/.test(u) ? 'Rescrisă de mână; textul vechi a trecut în istoric.' : /\(observația [^,]+, închisă cu „([^”]+)”/.test(u) ? `Trecută în istoric: observația s-a închis cu „${/închisă cu „([^”]+)”/.exec(u)[1]}”.` : 'Înlocuită; a trecut în istoric.';
  else if (fel === 'retras') text = 'Retrasă în istoric: termenul ei a trecut.';
  else if (fel === 'contopit') text = 'Strânsă din mai multe note, într-una mai generală.';
  else text = 'Strânsă cu altele într-o notă mai generală; a trecut în istoric.';
  return { la: m.data, fel, text };
}

// Cine a scris nota, după mișcările ei: discuția de unde vine (prima numită) și vorbele omului (primele găsite).
function deUnde(loc, miscari, cache) {
  const cu = miscari.find((m) => m.discutia && ['adaugă', 'înlocuiește', 'contopește', 'întărește'].includes(m.miscare));
  const v = miscari.find((m) => m.vorbe);
  return { discutia: cu ? discutia(loc, cu.discutia, cache) : null, vorbe: v ? v.vorbe : null };
}

// ---------- Ce e la fel pentru toți agenții locului ----------

// Ultima noapte în care somnul locului a mers și câte nopți au trecut de atunci fără el. Un somn făcut e o notă a
// somnului cu „Pe scurt” fără „căzut”, sau o rulare reușită a procesului somnului (și „sarita · nimic nou”, care nu
// lasă notă). Nopțile se numără ca la ceas: înainte de 6 dimineața, noaptea de azi nu s-a încheiat. Pe ce calculator
// se face nu se spune: programul nu ține asta nicăieri.
function stareaSomnului(loc, { acum = new Date(), rulari = null } = {}) {
  const zile = new Set();
  const dir = path.join(loc, cale.somn());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse(); } catch { fis = []; }
  for (const f of fis) {
    const t = citeste(path.join(dir, f)) || '';
    const pe = t.split(/^## Pe scurt/m).slice(1);
    if (pe.some((x) => !/\*\*căzut\*\*/.test(x.split(/^## /m)[0]))) { zile.add(f.slice(0, 10)); break; }
  }
  let r = rulari;
  if (!r) { try { r = require('./ceas').randuri(loc).map((x) => ({ la: x.inceput, proces: x.id, rezultat: x.rezultat })); } catch { r = []; } }
  for (const x of r) if (x.proces === PROCES_SOMN && SOMN_FACUT.includes(x.rezultat) && Number.isFinite(Date.parse(x.la))) zile.add(ziLocala(new Date(x.la)));
  const ultima = [...zile].sort().pop() || null;
  if (!ultima) return { ultima: null, noptiFara: null };
  const n = nrZi(ziLocala(acum)) - nrZi(ultima) - (acum.getHours() < 6 ? 1 : 0);
  return { ultima, noptiFara: Math.max(0, n) };
}

// Memoria are copie: locul are un depozit la distanță. Aceeași verificare ca pornirea sesiunii („local” la
// sincronizare: `git rev-parse --abbrev-ref @{u}` nu merge). Fără Git, null.
function copia(loc) {
  // un folder `.git` fără HEAD nu e un depozit (îl lasă lacătul taskurilor într-un loc fără Git)
  const g = path.join(loc, '.git');
  try { if (fs.statSync(g).isDirectory() && !fs.existsSync(path.join(g, 'HEAD'))) return null; } catch { return null; }
  try { return require('./sincronizare').git(loc, ['rev-parse', '--abbrev-ref', '@{u}'], { timeout: 10000 }).cod === 0; } catch { return null; }
}

function stareaLocului(loc, { acum = new Date(), rulari = null } = {}) {
  let miscari = [];
  try { miscari = somn().miscarile(loc); } catch { miscari = []; }
  return { miscari, somn: stareaSomnului(loc, { acum, rulari }), copie: copia(loc) };
}

// ---------- Părțile caietului ----------

const cuNume = (l) => l.filter((n) => n.nume);
function caietul(loc, rol) {
  const peDeRost = C.citesteParte(loc, rol, 'pe-de-rost').note;
  const teme = C.teme(loc, rol).map((t) => ({ tema: t, note: C.citesteParte(loc, rol, t).note }));
  const zilei = C.citesteParte(loc, rol, 'zilei').randuri.filter((r) => /^\s*[-*]\s+\S/.test(r)).length;
  return { peDeRost, teme, zilei };
}
const istoricBrut = (loc, rol) => C.aniIstoric(loc, rol).flatMap((a) => C.citesteParte(loc, rol, `istoric/${a}`).note.map((n) => ({ ...n, an: a })));

// Despre om, în locul personal: extrasul (`pe-scurt.md`), preferințele și „Aflat în lucru” din profil.
function profilul(personal) {
  const D = asezare();
  const A = require('./somn-apeluri');
  const peScurt = (() => {
    const t = citeste(path.join(personal, cale.peScurt()));
    if (t == null) return null;
    const corp = t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/<!--[\s\S]*?-->/g, '').trim();
    return corp || null;
  })();
  const preferinte = D.preferinte(personal).filter((p) => !p.inlocuita);
  // preferințele scrise fără forma notei: titlul și textul, cum sunt
  const faraForma = [];
  const dir = path.join(personal, cale.preferinte());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort(); } catch { fis = []; }
  for (const f of fis) {
    const t = citeste(path.join(dir, f));
    if (t == null) continue;
    const antet = (/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t) || [])[1] || '';
    if (/^(inlocuita_de|retrasa):/m.test(antet) || note.citesteText(t).length) continue;
    const titlu = ((/^titlu:\s*(.*)$/m.exec(antet) || [])[1] || '').replace(/^["„]|["”]$/g, '').trim();
    const corp = note.textFinal(t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^#+\s+/gm, ''));
    if (titlu || corp) faraForma.push({ titlu: titlu || null, text: corp || '' });
  }
  return { peScurt, preferinte, faraForma, aflat: D.noteProfil(personal, A.FISIERE_PROFIL) };
}

// Ce a aflat agentul despre organizație (`roluri/<rol>/organizatia.md`): rândurile de listă, cu titlul de deasupra.
// Un rând care începe cu o dată („2026-11-20 · …”) o arată; unul fără dată se arată fără dată. Niciun format nou.
function organizatia(loc, rol) {
  const t = citeste(path.join(loc, cale.dirRol(rol), 'organizatia.md'));
  if (t == null) return [];
  const out = [];
  let sectiune = null;
  for (const r of t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const h = /^#{2,3}\s+(.+?)\s*$/.exec(r);
    if (h) { sectiune = h[1]; continue; }
    const li = /^\s*[-*]\s+(.+?)\s*$/.exec(r);
    if (!li) continue;
    const n = note.citesteRand(`- ${li[1]}`);
    if (n) { out.push({ text: n.text, data: n.data, sectiune }); continue; }
    const d = /^(\d{4}-\d{2}-\d{2})\s*[·:–—-]\s*(.+)$/.exec(li[1]);
    out.push(d && note.eData(d[1]) ? { text: note.textFinal(d[2]), data: d[1], sectiune } : { text: note.textFinal(li[1]), data: null, sectiune });
  }
  return out.filter((x) => x.text && !/^_.*_$/.test(x.text));
}

// Antetele cărților, fără textul lor: o carte poate avea sute de mii de caractere, iar rezumatul se face la fiecare
// instantaneu. Se citește doar începutul fișierului, cât ține antetul.
function antetele(dir) {
  const B = biblioteca();
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !B.NU_SUNT_CARTI.includes(f)).sort(); } catch { return []; }
  return fis.map((f) => {
    let cap = '';
    let fd = null;
    try { fd = fs.openSync(path.join(dir, f), 'r'); const b = Buffer.alloc(8192); cap = b.subarray(0, fs.readSync(fd, b, 0, b.length, 0)).toString('utf8'); } catch { cap = ''; } finally { if (fd !== null) try { fs.closeSync(fd); } catch { /* închis */ } }
    const m = /^---\r?\n[\s\S]*?\r?\n---/.exec(cap);
    const date = m ? (require('./yaml').frontmatter(`${m[0]}\n`).date || {}) : {};
    const fel = date.fel || 'carte';
    const zi = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));
    return { fisier: f, titlu: date.titlu || f.replace(/\.md$/, ''), fel, putere: B.PUTERI.includes(String(date.putere)) ? String(date.putere) : B.putereImplicita(fel),
      formaDin: zi(date.forma_din), verificatLa: zi(date.verificat_la), seVerifica: date.se_verifica || 'niciodata' };
  });
}

function cartile(loc, rol, { acum = new Date() } = {}) {
  const B = biblioteca();
  const dir = path.join(loc, cale.biblioteca(rol));
  const carti = antetele(dir);
  let alePachetului = null;
  try { alePachetului = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(loc, cale.dirRol(rol), 'pachet.json'), 'utf8')).fisiere || {}).filter((r) => r.startsWith(`roluri/${rol}/biblioteca/`)).map((r) => path.basename(r))); } catch { alePachetului = null; }
  const s = semne.citeste(loc, rol);
  const titlul = new Map(carti.map((c) => [c.fisier.replace(/\.md$/, ''), c.titlu]));
  const zi = ziLocala(acum);
  return {
    carti: carti.map((c) => {
      const id = c.fisier.replace(/\.md$/, '');
      return {
        carte: id, titlu: String(c.titlu), putere: c.putere, dinPachet: alePachetului ? alePachetului.has(c.fisier) : null,
        seVerifica: String(c.seVerifica || 'niciodata'), verificatLa: c.verificatLa || null, formaDin: c.formaDin || null, veche: B.eVeche(c, zi),
        deReverificat: s.semne.filter((x) => x.carte === id && x.deReverificat).length,
      };
    }),
    semne: s.semne.map((x) => ({ carte: x.carte, titluCarte: titlul.get(x.carte) || x.carte, loc: x.titlu, text: x.text, intariri: x.intariri || 1, ultima: x.ultima || null, deReverificat: !!x.deReverificat })),
    nuNePrivesc: s.nuNePrivesc.map((x) => ({ carte: x.carte, titluCarte: titlul.get(x.carte) || x.carte, loc: x.titlu || null, text: x.text })),
  };
}

// ---------- O notă, pentru pagină ----------

function faNota(n, unde, ctx) {
  const ale = n.nume ? (ctx.peNume.get(n.nume) || []) : [];
  const drum = ale.map((m) => pasul(m, { personal: ctx.personal, discutia: m.discutia ? discutia(ctx.loc, m.discutia, ctx.conv) : null })).filter(Boolean);
  const inlocuieste = (n.inlocuieste || []).map((x) => {
    const v = ctx.vechi.get(x);
    if (v) return { nume: x, text: v.text, provenienta: PROV(v.provenienta), data: v.data };
    const m = (ctx.peNume.get(x) || []).filter((y) => y.miscare === 'înlocuită' || y.miscare === 'contopită').pop();
    return m ? { nume: x, text: m.text, provenienta: PROV(m.provenienta), data: null } : null;
  }).filter(Boolean);
  const iesire = ale.filter((m) => ['înlocuită', 'contopită', 'retrage'].includes(m.miscare) || (m.miscare === 'coboară' && /în istoric/.test(m.unde))).pop();
  const inlDe = iesire && /\(de (n-[a-z0-9]+)|\(în (n-[a-z0-9]+)\)/.exec(iesire.unde);
  return {
    nume: n.nume || null, text: n.text, data: n.data, sursa: n.sursa, provenienta: PROV(n.provenienta),
    intariri: n.intariri || 1, ultima: n.ultima || n.data, panaLa: n.panaLa || null, carti: n.carti || [], deReverificat: !!n.deReverificat,
    dinCitit: (n.alte || []).some((x) => fara(x) === fara('din conținut citit')),
    parte: unde.parte, tema: unde.tema || null,
    deUnde: deUnde(ctx.loc, ale, ctx.conv), drum, inlocuieste,
    iesita: unde.parte === 'istoric' ? { fel: iesire ? VERB[iesire.miscare] : null, la: iesire ? iesire.data : null, inlocuitaDe: inlDe ? (inlDe[1] || inlDe[2]) : null } : null,
  };
}

function context(loc, rol, { personal, stare }) {
  const miscari = (stare && stare.miscari) || somn().miscarile(loc);
  const peNume = new Map();
  for (const m of miscari) {
    if (m.miscare === 'aceeași') continue;
    if (!peNume.has(m.nume)) peNume.set(m.nume, []);
    peNume.get(m.nume).push(m);
  }
  const vechi = new Map(istoricBrut(loc, rol).filter((n) => n.nume).map((n) => [n.nume, n]));
  return { loc, rol, personal, miscari, peNume, vechi, conv: new Map() };
}

// ---------- Nopțile ----------

// Nopțile cu mișcări ale agentului, cele mai noi întâi: pe fiecare, notele atinse, o dată fiecare, cu felurile lor
// („înlocuit” și „urcat” pe același rând). Nota veche, înlocuită sau strânsă, nu are rândul ei: apare la cea nouă.
// `gaseste(nume, m)` dă nota de arătat (cea de acum, dacă mai e în memorie).
function noptile(miscari, rol, gaseste = () => null, { cate = NOPTI } = {}) {
  const pe = new Map();
  for (const m of miscari) {
    if (m.agent !== rol || !VERB[m.miscare] || ['înlocuită', 'contopită'].includes(m.miscare)) continue;
    if (!pe.has(m.data)) pe.set(m.data, []);
    const l = pe.get(m.data);
    const x = l.find((y) => y.nume === m.nume);
    if (x) { if (!x.fel.includes(VERB[m.miscare])) x.fel.push(VERB[m.miscare]); } else l.push({ nume: m.nume, fel: [VERB[m.miscare]], m });
  }
  return [...pe.keys()].sort().reverse().slice(0, cate).map((data) => ({
    data, miscari: pe.get(data).map((x) => ({ fel: x.fel, nota: gaseste(x.nume, x.m) })).filter((x) => x.nota),
  })).filter((n) => n.miscari.length);
}

// Ce a adus ultima noapte a agentului: câte note noi și câte schimbări.
function ceAAdus(miscari, rol) {
  const n = noptile(miscari, rol, (nume) => ({ nume }), { cate: 1 })[0];
  if (!n) return null;
  const noi = n.miscari.filter((x) => x.fel.includes('adaugat')).length;
  return { data: n.data, noi, schimbari: n.miscari.length - noi };
}

// ---------- Rezumatul (contractul, la rol) ----------

function rezumat(loc, rol, { treapta = null, personal = null, stare = null, acum = new Date() } = {}) {
  const st = stare || stareaLocului(loc, { acum });
  const m = T.margini(treapta);
  const c = caietul(loc, rol);
  const ist = C.aniIstoric(loc, rol).reduce((s, a) => s + C.citesteParte(loc, rol, `istoric/${a}`).note.length, 0);
  const b = cartile(loc, rol, { acum });
  let despre;
  if (personal) {
    const p = profilul(personal);
    despre = { fel: 'profil', peScurt: !!p.peScurt, preferinte: p.preferinte.length + p.faraForma.length, aflat: p.aflat.length, randuri: 0 };
  } else despre = { fel: 'organizatie', peScurt: false, preferinte: 0, aflat: 0, randuri: organizatia(loc, rol).length };
  const deRev = c.peDeRost.filter((n) => n.deReverificat).length + c.teme.reduce((s, t) => s + t.note.filter((n) => n.deReverificat).length, 0);
  return {
    treapta: m.treapta, margini: { peDeRost: m.peDeRost, teme: m.teme },
    peDeRost: c.peDeRost.length, teme: c.teme.filter((t) => t.note.length).length, noteInTeme: c.teme.reduce((s, t) => s + t.note.length, 0),
    noteleZilei: c.zilei, istoric: ist, despre,
    carti: b.carti.length, cartiVechi: b.carti.filter((x) => x.veche).length, semne: b.semne.length,
    deReverificat: deRev + b.semne.filter((x) => x.deReverificat).length,
    somn: { ultima: st.somn.ultima, noptiFara: st.somn.noptiFara, ultimaNoapte: ceAAdus(st.miscari, rol) },
    copie: st.copie,
  };
}

// ---------- Memoria întreagă (la cerere) ----------

function memoria(loc, rol, { treapta = null, personal = null, acum = new Date(), stare = null } = {}) {
  const st = stare || stareaLocului(loc, { acum });
  const ctx = context(loc, rol, { personal: !!personal, stare: st });
  const c = caietul(loc, rol);
  const vii = new Map();
  const pune = (n, unde) => { const x = faNota(n, unde, ctx); if (x.nume) vii.set(x.nume, x); return x; };
  const peDeRost = c.peDeRost.map((n) => pune(n, { parte: 'pe-de-rost', tema: (ctx.peNume.get(n.nume) || []).map((m) => (/tema „([^”]+)”/.exec(m.unde) || [])[1]).filter(Boolean).pop() || null }));
  const teme = c.teme.filter((t) => t.note.length).map((t) => ({ tema: t.tema, note: t.note.map((n) => pune(n, { parte: 'tema', tema: t.tema })) }));
  let despre;
  if (personal) {
    const p = profilul(personal);
    despre = {
      fel: 'profil', peScurt: p.peScurt,
      preferinte: p.preferinte.map((x) => pune(x.nota, { parte: 'preferinta' })), faraForma: p.faraForma,
      aflat: p.aflat.map((x) => pune(x.nota, { parte: 'profil', tema: x.fisier })), randuri: [],
    };
  } else despre = { fel: 'organizatie', peScurt: null, preferinte: [], faraForma: [], aflat: [], randuri: organizatia(loc, rol) };
  const gaseste = (nume, m) => vii.get(nume) || (ctx.vechi.has(nume) ? faNota(ctx.vechi.get(nume), { parte: 'istoric' }, ctx)
    : faNota({ nume, text: m.text, data: m.data, sursa: '', provenienta: m.provenienta || 'dedus de model', intariri: 1, ultima: m.data, carti: [], alte: [] }, { parte: 'necunoscut' }, ctx));
  const b = cartile(loc, rol, { acum });
  return {
    rezumat: rezumat(loc, rol, { treapta, personal, stare: st, acum }),
    nopti: noptile(st.miscari, rol, gaseste),
    peDeRost, teme, despre, ...b,
  };
}

// ---------- Istoricul (la cerere, cu căutare) ----------

// Căutarea din v1 (Puntea, `GET /memorie?q=`): fără diacritice și fără majuscule; toate cuvintele (cel mult 8) trebuie să
// fie în text.
function cautaPotriveste(text, cauta) {
  const cuv = fara(cauta).split(/\s+/).filter(Boolean).slice(0, CUVINTE_MAX);
  const t = fara(text);
  return cuv.every((w) => t.includes(w));
}

function istoricul(loc, rol, { cauta = '', personal = null, stare = null } = {}) {
  const st = stare || { miscari: somn().miscarile(loc) };
  const ctx = context(loc, rol, { personal: !!personal, stare: st });
  const toate = istoricBrut(loc, rol).map((n) => faNota(n, { parte: 'istoric' }, ctx));
  const alese = toate.filter((n) => !String(cauta || '').trim() || cautaPotriveste(`${n.text} ${n.sursa}`, cauta))
    .sort((a, b) => String((b.iesita && b.iesita.la) || b.ultima).localeCompare(String((a.iesita && a.iesita.la) || a.ultima)) || String(b.data).localeCompare(String(a.data)));
  return { total: toate.length, gasite: alese.length, note: alese.slice(0, ISTORIC_MAX), cauta: String(cauta || '') };
}

module.exports = { NOPTI, ISTORIC_MAX, VERB, stareaLocului, stareaSomnului, copia, rezumat, memoria, istoricul, pasul, noptile, ceAAdus, discutia, organizatia, profilul, cartile, cautaPotriveste, faNota, ziuaConversatiei };
