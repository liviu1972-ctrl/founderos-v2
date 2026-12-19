'use strict';
// Datele paginii agentului (§13, „Pagina agentului, aceeași pentru orice agent”; §19, 60 și 66) și ale plăcii
// asistentului de pe Pagina omului: doar ce are programul, fără nimic inventat.
//   cand(declansator)       ora ca fereastră a declanșatorului („în fiecare dimineață, între 7 și 9”); ora exactă
//                           se spune doar la ultima rulare (§19, 66, punctul 6)
//   caietul(loc, rol)       notele caietului: numărate și datate doar unde au titluri cu dată; altfel doar titlurile
//                           (punctul 3)
//   mersulOnboardingului    pașii minimului din lista de confirmări a asistentului (`cunoastere/profil/de-confirmat.md`),
//                           cât îi țin fișierele (punctul 2)
//   costul(...)             luna în curs: rulările agentului și sesiunile lui din pagină, fără discuțiile din chat
//                           (punctul 4)
//   ultimulRezultat(...)    rezultatul ultimului caz al unui proces cu declanșator automat: textul întreg, taskurile
//                           propuse și care au fost păstrate (§8, „Ce face asistentul singur pentru om”); din 1.16,
//                           și valorile lor de acum, amânatele care au revenit și alegerile omului
//   propunerea(loc, cheie)  1.16: o propunere, citită direct după cheie (taskul rulării → cazul → pagina → rândul)
//   agenda(text)            întâlnirile zilei, din rezultatul procesului de dimineață (placa calendarului, §13)
//   pozaRolului(loc, rol)   fața agentului în aplicație: `roluri/<rol>/poza.png` (sau .jpg, .jpeg, .webp), pusă de om
//                           sau de asistent lângă fișă (22 nov., §7, §13)

const fs = require('fs');
const path = require('path');
const model = require('./model');
const antet = require('./antet');
const { ID } = require('./structura');

const sir = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

// ---------- Poza agentului ----------

// Numele fixe, în ordinea în care se caută; primul care există hotărăște (și când e prea mare: atunci rămâne litera).
const POZE = [['poza.png', 'image/png'], ['poza.jpg', 'image/jpeg'], ['poza.jpeg', 'image/jpeg'], ['poza.webp', 'image/webp']];
const POZA_MAX = 2 * 1024 * 1024;

// { abs, tip, ms } sau null: doar un fișier obișnuit (nu o legătură), din folderul rolului al acestui loc, de cel mult
// 2 MB. `ms` e ștampila fișierului (mtime), ca adresa din contract să se schimbe când se schimbă poza.
function pozaRolului(loc, rol) {
  if (!ID.test(String(rol || ''))) return null;
  for (const [nume, tip] of POZE) {
    const abs = path.join(loc, 'roluri', rol, nume);
    let info;
    try { info = fs.lstatSync(abs); } catch { continue; }
    if (!info.isFile() || info.size > POZA_MAX) return null;
    try {
      const radacina = fs.realpathSync(loc);
      if (!fs.realpathSync(abs).startsWith(radacina + path.sep)) return null;
    } catch { return null; }
    return { abs, tip, ms: Math.trunc(info.mtimeMs) };
  }
  return null;
}

// ---------- Fereastra declanșatorului ----------

// Partea zilei după intervalul de ore: dimineața (până la 12), după-amiaza (12–17), seara (de la 17), noaptea (0–5).
function parteaZilei(o) {
  if (o.de < 5) return ['noapte', 'noaptea'];
  if (o.de < 12) return ['dimineață', 'dimineața'];
  if (o.de < 17) return ['după-amiază', 'după-amiaza'];
  return ['seară', 'seara'];
}

// „în fiecare dimineață, între 7 și 9”, „o dată pe săptămână, dimineața, între 7 și 9”, „în fiecare zi lucrătoare”,
// „o dată pe lună, pe 1”, „la 3 zile”, „la emailurile de la …”. Un proces pornit de om nu are fereastră: null.
function cand(dec) {
  if (!dec || !dec.fel || dec.fel === 'om') return null;
  if (dec.fel === 'email') return `la emailurile de la ${sir(dec.de_la || dec.deLa) || 'un expeditor nespus'}`;
  const c = model.cadenta(dec.cadenta);
  const o = model.ore(dec.ore);
  const z = model.ziua(dec.ziua);
  const f = sir(dec.fereastra);
  const ore = o ? `între ${o.de} și ${o.pana}` : null;
  // rețeta 3: procesul oprit („niciodata”, cu motivul) și cel care pornește doar când programul are ce arăta (`doar_daca`)
  const doar = sir(dec.doar_daca || dec.doarDaca);
  const cuDoar = (s) => (s && doar ? `${s}, ${require('./masuratori').cand(doar)}` : s);
  if (!c) return o ? ore : null;
  if (c.tip === 'niciodata') return `nu rulează (frecvența „niciodată”)${sir(dec.motiv) ? `: ${sir(dec.motiv)}` : ''}`;
  if (c.tip === 'zilnic') {
    if (o) return cuDoar(`în fiecare ${parteaZilei(o)[0]}${f === 'zi-lucratoare' ? ' lucrătoare' : ''}, ${ore}`);
    return cuDoar(f === 'noaptea' ? 'în fiecare noapte' : f === 'zi-lucratoare' ? 'în fiecare zi lucrătoare' : 'în fiecare zi');
  }
  const pe = z ? `, pe ${z}` : '';
  const cat = { saptamanal: 'o dată pe săptămână', lunar: `o dată pe lună${pe}`, trimestrial: `o dată pe trimestru${pe}`, semestrial: `o dată la șase luni${pe}`, anual: `o dată pe an${pe}`, zile: `la ${c.n} zile` }[c.tip];
  const zile = f === 'zi-lucratoare' ? ', în zi lucrătoare' : f === 'noaptea' && !o ? ', noaptea' : '';
  return cuDoar(`${cat}${zile}${o ? `, ${parteaZilei(o)[1]}, ${ore}` : ''}`);
}

// Cadența, scurt, pentru rezumatul unui rând („2 treburi singură, în fiecare zi”).
function cadentaScurt(dec) {
  if (!dec || dec.fel === 'om') return null;
  if (dec.fel === 'email') return 'la email';
  const c = model.cadenta(dec.cadenta);
  return !c ? null : { zilnic: 'în fiecare zi', saptamanal: 'în fiecare săptămână', lunar: 'în fiecare lună', trimestrial: 'în fiecare trimestru', semestrial: 'la șase luni', anual: 'în fiecare an', niciodata: 'nu rulează' }[c.tip] || `la ${c.n} zile`;
}

// ---------- Caietul ----------

const LUNI = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'];
const doi = (n) => String(n).padStart(2, '0');
// O dată scrisă într-un titlu: „2026-11-17” sau „17 nov. 2026”, „17 noiembrie” (fără an: anul de acum). → AAAA-LL-ZZ
function dataDin(text, an = new Date().getFullYear()) {
  const t = String(text || '');
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const ro = /\b(\d{1,2})\s+(ian|feb|mar|apr|mai|iun|iul|aug|sep|oct|noi|nov|dec)[a-zăâîșț]*\.?(?:\s+(\d{4}))?/i.exec(t);
  if (!ro) return null;
  const luna = LUNI.indexOf(ro[2].toLowerCase() === 'nov' ? 'noi' : ro[2].toLowerCase()) + 1;
  const zi = Number(ro[1]);
  return luna && zi >= 1 && zi <= 31 ? `${ro[3] || an}-${doi(luna)}-${doi(zi)}` : null;
}

// Notele unui text de caiet: titlurile de capitol (`##`, `###`); fără ele, rândurile de listă de la marginea stângă.
function noteDinText(text) {
  const randuri = String(text || '').replace(/^---[\s\S]*?\n---\n?/, '').split(/\r?\n/);
  const titluri = randuri.map((r) => /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(r)).filter(Boolean).map((m) => m[1]);
  if (titluri.length) return titluri;
  return randuri.map((r) => /^[-*]\s+(.+)$/.exec(r)).filter(Boolean).map((m) => m[1]);
}

const curat = (t) => String(t).replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

// { numar, note: [{ titlu, data }] }: `numar` și datele doar când notele au titluri cu dată (cele mai noi întâi);
// altfel `numar` e null, iar `note` sunt ultimele titluri, în ordinea din caiet. Cel mult `cate` note.
function caietul(loc, dirRol, { cate = 5, an } = {}) {
  const note = [];
  const fis = path.join(loc, 'roluri', dirRol, 'caiet.md');
  try { for (const t of noteDinText(fs.readFileSync(fis, 'utf8'))) note.push(t); } catch { /* fără caiet.md */ }
  const dir = path.join(loc, 'roluri', dirRol, 'caiet');
  try {
    for (const f of fs.readdirSync(dir).filter((x) => /\.md$/i.test(x)).sort()) {
      let titlu = null;
      try {
        const { date, corp } = antet.citeste(loc, path.relative(loc, path.join(dir, f)).split(path.sep).join('/'));
        const h = /^#\s+(.+)$/m.exec(corp || '');
        titlu = sir(date.titlu) || (h ? h[1] : null);
        const d = sir(date.data) || sir(date.la) || sir(date.creat_la);
        if (titlu && d && !dataDin(titlu, an)) titlu = `${titlu} (${d})`;
      } catch { /* o notă fără antet: numele fișierului */ }
      note.push(titlu || `${f.replace(/\.md$/i, '')}`);
    }
  } catch { /* fără folderul caiet */ }
  // data de la începutul titlului („2026-11-17 · …”) se arată o dată, ca dată, nu și în titlu
  const faraData = (t) => t.replace(/^\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+[a-zăâîșț]+\.?(?:\s+\d{4})?)\s*[·:–—-]\s*/i, '');
  const toate = note.map((t) => ({ titlu: curat(dataDin(t, an) ? faraData(t) : t), data: dataDin(t, an) })).filter((x) => x.titlu);
  const datate = toate.filter((x) => x.data);
  if (datate.length) {
    const ordonate = datate.map((x, i) => [x, i]).sort((a, b) => b[0].data.localeCompare(a[0].data) || b[1] - a[1]).map(([x]) => x);
    return { numar: datate.length, note: ordonate.slice(0, cate) };
  }
  return { numar: null, note: toate.slice(-cate).map((x) => ({ titlu: x.titlu, data: null })) };
}

// ---------- Onboardingul asistentului ----------

// Pașii minimului, din lista de confirmări a locului personal: [{ titlu, facut }], sau null fără listă. Codul reprizei
// („(R0)”) e al asistentului, nu al omului: nu ajunge pe ecran.
function mersulOnboardingului(loc) {
  let text;
  try { text = fs.readFileSync(path.join(loc, 'cunoastere', 'profil', 'de-confirmat.md'), 'utf8'); } catch { return null; }
  const m = /^##\s+Minimul onboardingului\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(text);
  if (!m) return null;
  const pasi = m[1].split(/\r?\n/).map((r) => /^\s*-\s*\[([ xX])\]\s*(.+)$/.exec(r)).filter(Boolean)
    .map((x) => ({ titlu: curat(x[2].replace(/\s*\(R\d+\)\s*$/, '')), facut: x[1].toLowerCase() === 'x' }));
  return pasi.length ? pasi : null;
}

// Rândul `Pauză până la: AAAA-LL-ZZ` din lista de confirmări („nu mă mai întreba”), oriunde în ea; null fără el.
function pauzaOnboardingului(loc) {
  let text;
  try { text = fs.readFileSync(path.join(loc, 'cunoastere', 'profil', 'de-confirmat.md'), 'utf8'); } catch { return null; }
  const m = /^\s*(?:[-*]\s+)?Pauză până la:?\s*(\d{4}-\d{2}-\d{2})/m.exec(text.replace(/<!--[\s\S]*?-->/g, ''));
  return m ? m[1] : null;
}

// Propunerea zilnică a onboardingului, la pornirea sesiunii în locul personal (din v1, `hooks/session-start.js`,
// `sectiuneOnboarding`): cât minimul nu e gata, sesiunea află „minimul N din 7” și pasul următor și îl propune cel
// mult o dată pe zi pe acest calculator; „Pauză până la” o oprește până la dată. Funcție pură: ziua ultimei propuneri
// (`oferitLa`) o ține cine o cheamă, local. → { text, oferit } (oferit: s-a cerut propunerea azi), sau null.
function propunereaOnboardingului(pasi, { azi, pauza = null, oferitLa = null, personaj = 'asistentul' } = {}) {
  if (!Array.isArray(pasi) || !pasi.length) return null;
  const gata = pasi.filter((p) => p.facut).length;
  if (gata >= pasi.length) return null;
  const rest = pasi.length - gata;
  const urmator = pasi.find((p) => !p.facut).titlu;
  const cap = `founderOS: onboardingul omului, minimul ${gata} din ${pasi.length}; pasul următor: ${urmator.replace(/[.\s]+$/, '')}.`;
  if (pauza && pauza >= azi) return { text: `${cap} E în pauză până la ${pauza}, la cererea omului: nu-l propui; răspunzi doar dacă omul întreabă.\n`, oferit: false };
  if (oferitLa === azi) return { text: `${cap} Propunerea de azi s-a făcut deja: nu o repeta; o reiei doar dacă omul cere.\n`, oferit: false };
  return {
    text: `${cap} Azi, o singură dată, după ce răspunzi la cererea omului (nu în mijlocul unei treburi), ${personaj} propune într-un rând: „mai sunt ${rest} din minim; pasul următor, cam 10 minute, acum?”. „Nu acum”: nu mai revii azi. „Nu mă mai întreba”: rândul \`Pauză până la: AAAA-LL-ZZ\` în \`cunoastere/profil/de-confirmat.md\` (data spusă de om sau peste două săptămâni). Cum se face: \`roluri/personal-asistent/indrumari/onboarding.md\`.\n`,
    oferit: true,
  };
}

// ---------- Costul ----------

const luna = (d) => { const x = new Date(d); return `${x.getFullYear()}-${doi(x.getMonth() + 1)}`; };
const suma = (l) => (l.some((x) => Number.isFinite(x.cost)) ? Math.round(l.reduce((s, x) => s + (Number.isFinite(x.cost) ? x.cost : 0), 0) * 10000) / 10000 : null);

// Costul lunii în curs al agentului rolului `rol`: rulările lui (`memorie/rulari/`, cu rolul activității rulate) și
// sesiunile pornite din pagină cu el (`memorie/interfata/`, rândurile „rolul <rol>; …”). Discuțiile din chat nu se
// văd aici: aplicația nu le are.
function costul(rol, { rulari = [], apasari = [], acum = new Date() } = {}) {
  const aici = luna(acum);
  const r = rulari.filter((x) => x.rol === rol && luna(x.la) === aici);
  const al = new RegExp(`(^|; )rolul ${rol.replace(/[-]/g, '\\-')};`);
  const s = apasari.filter((x) => x.fel === 'sesiune' && luna(x.la) === aici && al.test(String(x.rezumat || '')));
  const total = [...r, ...s];
  return {
    luna: aici, total: suma(total), faraCost: total.filter((x) => !Number.isFinite(x.cost)).length,
    rulari: { numar: r.length, cost: suma(r) }, sesiuni: { numar: s.length, cost: suma(s) },
  };
}

// ---------- Rezultatul unui proces cu declanșator automat ----------

// O parte a paginii de rezultat: rândurile de sub titlul `## <nume>` (până la următorul `##`), sau null.
function parte(text, nume) {
  const m = new RegExp(`^##\\s+${nume}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'mi').exec(String(text || ''));
  return m ? m[1] : null;
}

// Taskurile propuse: în pagina de rezultat, partea `## Taskuri propuse` (șablonul procesului de seară), câte unul pe
// rând, `- <titlul> · <grupul> · <de ce> · → <unde>`; sau, într-o contribuție, `materiale` cu `{ fel: "task-propus",
// titlu, ziLucru?, durataMin?, unde? }`. Ce urmează după titlu e nota propunerii. `unde` (17 dec., §19, 147): partea
// de la capăt care începe cu „→”, locul muncii, scris de agent: „Personal” sau numele unei organizații a omului; null
// fără ea. E doar eticheta: „Păstrează” face taskul tot în locul personal.
// 19 dec. (arhitectura cazului fără activități, punctul 6): la o organizație, după loc vine „: <pentru ce>”, munca
// pentru care e taskul, în câteva cuvinte („→ Atelier Nord: comanda Brutăria Sud”); se desparte la primul „: ” de după
// loc. La „Personal”, tot ce e după „→” e locul. `pentruCe` e null fără el.
const UNDE = /^→\s*(.+)$/;
function locSiPentruCe(text) {
  const t = curat(text) || '';
  if (!t) return { unde: null, pentruCe: null };
  const i = t.indexOf(': ');
  if (i < 0) return { unde: t, pentruCe: null };
  if (/^personal$/i.test(t.slice(0, i).trim())) return { unde: curat(t.slice(0, i)), pentruCe: null };
  return { unde: curat(t.slice(0, i)) || null, pentruCe: curat(t.slice(i + 2)) || null };
}
function propuse(task, pagina) {
  const p = parte(pagina, 'Taskuri propuse');
  if (p) {
    const l = p.split(/\r?\n/).map((r) => /^\s*[-*]\s+(.+?)\s*$/.exec(r)).filter(Boolean).map((m) => m[1].split(/\s+·\s+/));
    if (l.length) {
      return l.map(([titlu, ...rest]) => {
        const u = rest.length ? UNDE.exec(rest[rest.length - 1]) : null;
        const nota = u ? rest.slice(0, -1) : rest;
        return { titlu: curat(titlu), nota: nota.length ? curat(nota.join(' · ')) : null, ziLucru: null, durataMin: null, ...(u ? locSiPentruCe(u[1]) : { unde: null, pentruCe: null }) };
      }).filter((x) => x.titlu);
    }
  }
  const contrib = [...((task && task.campuri && task.campuri.contributii) || [])].reverse();
  for (const c of contrib) {
    const l = (Array.isArray(c.materiale) ? c.materiale : []).filter((m) => m && typeof m === 'object' && m.fel === 'task-propus' && sir(m.titlu));
    if (l.length) {
      return l.map((m) => {
        const unde = sir(m.unde) || null;
        return { titlu: sir(m.titlu), nota: sir(m.nota), ziLucru: /^\d{4}-\d{2}-\d{2}$/.test(String(m.ziLucru || m.zi_lucru || '')) ? String(m.ziLucru || m.zi_lucru) : null, durataMin: Number.isInteger(m.durataMin || m.durata_min) ? (m.durataMin || m.durata_min) : null, unde, pentruCe: unde && !/^personal$/i.test(unde) ? sir(m.pentruCe || m.pentru_ce) || null : null };
      });
    }
  }
  return [];
}

// Pagina de rezultat a unui caz: fișierul Markdown din folderul lui (șabloanele „dimineața” și „seara” o scriu ca
// `<proces>.md`); cel numit după proces întâi.
function paginaCazului(caz, procesId) {
  const md = (caz.campuri.fisiere || []).filter((f) => /\.md$/i.test(f.nume) && typeof f.text === 'string');
  const f = md.find((x) => x.nume.toLowerCase() === `${procesId}.md`) || md[0];
  return f ? f.text : null;
}

// Cheia de creare a taskului făcut din a `i`-a propunere a unui task: aceeași păstrare, reluată, nu face un al doilea.
const cheiePropus = (taskId, i) => `propus:${taskId}/${i + 1}`;
const CHEIE_PROPUS = /^propus:(t-\d{8}-[a-z0-9]{8})\/(\d{1,2})$/;
const ZI_MS = 86400000;
const ziLocala = (d) => require('./structura').ziLocala(d);

// 1.16 (lucrul pregătit, raportul 105, §4.1): o propunere, așa cum e acum. `p` e rândul din pagina rulării (ce a scris
// agentul); `istoric` e al taskului rulării. Valorile sunt cele de acum (rândul și ultimele corectări); `propus0` e
// rândul, doar când s-a schimbat ceva. `lasat`: alegerea de acum, în afară de un „Nu acum” care a revenit (`pana` ≤ azi):
// atunci `lasat` e null, iar `amanat` spune când s-a amânat și până când.
// 19 dec. (punctul 6): și `pentruCe` (din rând), `destinatie` (cea corectată de om, sau null), `dinOficiu` (cea aleasă
// de program, din `oficiu(p)`, dată doar în locul personal; altfel null) și `pastratIn`, unde a ajuns taskul: din
// alegerile de pe taskul rulării (`taskuri.pastrareaPropunerii`), iar fără niciuna, după cheia de creare, în acest loc.
// `pastrat` rămâne cheia taskului făcut din ea, oriunde ar fi; în ce loc e, spune `pastratIn.loc`.
const NIMIC_IN = { nume: null, caz: null, cazTitlu: null, proces: null, procesTitlu: null, proiect: null, proiectTitlu: null, livrabil: null, cazNou: false, mutat: false, dorit: null };
function propunereaDeAcum(p, cheie, istoric, { pastrat = null, azi, oficiu = null }) {
  const T = require('./taskuri');
  const { valori, prin } = T.propusSchimbat(istoric, cheie);
  const rand = { titlu: p.titlu, ziLucru: p.ziLucru, durataMin: p.durataMin };
  const acum = { ...rand, ...valori };
  const schimbat = T.CAMPURI_PROPUS.some((k) => (acum[k] == null ? null : acum[k]) !== (rand[k] == null ? null : rand[k]));
  const l = T.propuseLasate(istoric).get(cheie) || null;
  const revenit = l && l.alegere === 'nu-acum' && l.pana && l.pana <= azi;
  const { are, unde } = T.pastrareaPropunerii(istoric, cheie);
  const pastratAici = are ? (unde ? `task:${unde.task}` : null) : pastrat;
  const pastratIn = are ? (unde ? { ...unde } : null) : pastrat ? { loc: 'personal', task: String(pastrat).replace(/^task:/, ''), ...NIMIC_IN } : null;
  let dinOficiu = null;
  if (typeof oficiu === 'function') { try { dinOficiu = oficiu(p) || null; } catch { dinOficiu = null; } }
  return {
    titlu: acum.titlu, nota: p.nota, ziLucru: acum.ziLucru == null ? null : acum.ziLucru, durataMin: acum.durataMin == null ? null : acum.durataMin,
    unde: p.unde == null ? null : p.unde, pentruCe: p.pentruCe == null ? null : p.pentruCe, creare: cheie, pastrat: pastratAici, lasat: l && !revenit ? { alegere: l.alegere, la: l.la, motiv: l.motiv, pana: l.pana } : null,
    propus0: schimbat ? rand : null, schimbatPrin: schimbat ? prin : null, amanat: revenit ? { la: l.la, pana: l.pana } : null,
    destinatie: valori.destinatie || null, dinOficiu, pastratIn,
  };
}

// Pagina de rezultat a unui caz, citită direct din folderul lui (fără instantaneu), cu aceeași alegere ca
// `paginaCazului`: `<proces>.md`, altfel primul fișier Markdown, în ordinea din folder.
function paginaDinFolder(loc, relCaz, procesId) {
  const dir = path.join(loc, String(relCaz).replace(/\.md$/, ''));
  const md = [];
  const umbla = (d) => {
    let intrari = [];
    try { intrari = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of intrari.sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) { umbla(abs); continue; }
      if (!/\.md$/i.test(e.name)) continue;
      try { if (fs.statSync(abs).size <= 64 * 1024) md.push({ nume: e.name, text: fs.readFileSync(abs, 'utf8') }); } catch { /* sare peste el */ }
    }
  };
  umbla(dir);
  const f = md.find((x) => x.nume.toLowerCase() === `${procesId}.md`) || md[0];
  return f ? f.text : null;
}

// 1.16: propunerea cu cheia `propus:<task>/<n>`, citită direct: taskul rulării → cazul lui → pagina → al n-lea rând.
// → { task (id-ul taskului rulării), caz, proces, n, rand (valorile agentului), ...propunerea de acum } sau eroare
// `inexistent` (câmpul `cheie`).
function propunerea(loc, cheie, { acum = new Date(), oficiu = null } = {}) {
  const nu = () => Object.assign(new Error(`Nu e nicio propunere „${cheie}”.`), { cod: 'inexistent', camp: 'cheie' });
  const m = CHEIE_PROPUS.exec(String(cheie || ''));
  if (!m) throw nu();
  const T = require('./taskuri');
  let S;
  try { S = T.gaseste(loc, m[1]); } catch { throw nu(); }
  if (!S.caz) throw nu();
  let C;
  try { C = require('./cazuri').gaseste(loc, S.caz); } catch { throw nu(); }
  const lista = propuse({ campuri: { contributii: S.contributii } }, paginaDinFolder(loc, C.cale, C.proces));
  const p = lista[Number(m[2]) - 1];
  if (!p) throw nu();
  const pastrat = T.toate(loc).find((x) => x.creare === cheie);
  const deAcum = propunereaDeAcum(p, cheie, S.istoric, { pastrat: pastrat ? `task:${pastrat.id}` : null, azi: ziLocala(acum), oficiu });
  return { task: S.id, caz: C.id, proces: C.proces, n: Number(m[2]), rand: { titlu: p.titlu, ziLucru: p.ziLucru, durataMin: p.durataMin }, istoric: S.istoric, ...deAcum };
}

// Ultimul rezultat al procesului `procesId`: al taskului din ultimul caz deschis (§8). `elemente`: toate elementele
// locului (taskurile cu contribuțiile lor); `rulari`: rulările locului, cele mai noi întâi.
// → { la, rezultat, rezumat, text, agenda, task, propuse, alegeri } sau null; o propunere:
// { titlu, nota, ziLucru, durataMin, unde, creare, pastrat, lasat, propus0, schimbatPrin, amanat }.
// `lasat`: null sau { alegere: facut | nu-e-cazul | nu-acum, la, motiv, pana }, ce a ales omul în loc de „Păstrează”
// (24 nov.; 1.16). 1.16: și propunerile amânate din cazurile de dinainte ale procesului (cel mult 14 zile) care au
// revenit (`amanat`), cu cheia lor, iar `alegeri` sunt alegerile omului pe propunerile procesului, cele mai noi întâi.
// `faraRezultat`: activitățile procesului care doar duc rezultatul la om (`prin: scrie-omului`,
// `model.activitatiFaraRezultat`): taskul lor nu e al rulării, deci nici rezultatul, nici cheile propunerilor (146b, 1).
// 19 dec.: `oficiu(p)`, dată doar în locul personal, alege destinația din oficiu a unei propuneri (`dinOficiu`).
function ultimulRezultat(elemente, procesId, rulari = [], { acum = new Date(), faraRezultat = new Set(), oficiu = null } = {}) {
  const cazuri = elemente.filter((e) => e.tip === 'caz' && e.campuri.proces === procesId)
    .sort((a, b) => String(b.campuri.deschisLa).localeCompare(String(a.campuri.deschisLa)));
  const rul = rulari.find((x) => x.proces === procesId) || null;
  if (!cazuri.length) return null;
  const caz = cazuri[0];
  const taskulRularii = (c) => elemente.filter((e) => e.tip === 'task' && e.campuri.caz === c.id && !faraRezultat.has(e.campuri.activitate)).sort((a, b) => String(a.campuri.creataLa).localeCompare(String(b.campuri.creataLa))).pop() || null;
  const t = taskulRularii(caz);
  const contrib = t ? (t.campuri.contributii || []) : [];
  const ultimaContributie = contrib.length ? sir(contrib[contrib.length - 1].rezumat) : null;
  // rezumatul pe un rând: al taskului (explicația sau ultima contribuție), altfel al rulării
  const rezumat = (t ? sir(t.campuri.explicatie) : null) || ultimaContributie || sir(caz.campuri.rezultat) || (rul ? sir(rul.rezumat) : null);
  // rezultatul întreg: pagina din folderul cazului; fără ea, ce a scris rularea în task
  const pagina = paginaCazului(caz, procesId);
  const text = pagina || ultimaContributie || rezumat;
  const create = new Map(elemente.filter((e) => e.tip === 'task' && e.campuri.creare).map((e) => [e.campuri.creare, e.cheie]));
  const rulareaCazului = rul && t && rul.task === t.cheie ? rul : null;
  const azi = ziLocala(acum);
  // 24 nov. (hotărârea lui Liviu): ce a lăsat omul, din istoricul taskului rulării; 1.16: și ce a schimbat
  const deAcum = (x, p, i) => propunereaDeAcum(p, cheiePropus(x.id, i), x.campuri.istoric, { pastrat: create.get(cheiePropus(x.id, i)) || null, azi, oficiu });
  const ale = t ? propuse(t, pagina).map((p, i) => deAcum(t, p, i)) : [];
  // 1.16: „Nu acum” revine pe placă: propunerile cazurilor de dinainte (cel mult 14 zile) care au fost amânate și au
  // revenit; rămân și după ce omul le-a ales din nou, până la rularea următoare
  const prag = acum.getTime() - 14 * ZI_MS;
  const T = require('./taskuri');
  const revenite = [];
  const surse = [];
  for (const c of cazuri) {
    if (Date.parse(c.campuri.deschisLa) < prag) continue;
    const x = c === caz ? t : taskulRularii(c);
    if (!x) continue;
    const lista = c === caz ? propuse(t, pagina) : propuse(x, paginaCazului(c, procesId));
    surse.push({ istoric: x.campuri.istoric, titluri: new Map(lista.map((p, i) => [cheiePropus(x.id, i), p.titlu])) });
    if (c === caz) continue;
    lista.forEach((p, i) => {
      const k = cheiePropus(x.id, i);
      const ev = T.evenimentePropus(x.campuri.istoric, k);
      const aRevenit = ev.some((e) => e.alegere === 'nu-acum' && typeof e.pana === 'string' && e.pana <= azi);
      if (!aRevenit) return;
      const d = deAcum(x, p, i);
      const ultimul = ev.length ? String(ev[ev.length - 1].la) : '';
      if (d.amanat || (!d.lasat && !d.pastrat && !d.pastratIn) || ultimul >= String(caz.campuri.deschisLa)) {
        const ultimaAmanare = [...ev].reverse().find((e) => e.alegere === 'nu-acum');
        revenite.push({ ...d, amanat: d.amanat || { la: String(ultimaAmanare.la), pana: String(ultimaAmanare.pana) } });
      }
    });
  }
  let alegeri = [];
  try { alegeri = require('./pregatite').alegeri('task-propus', surse).slice(0, 20); } catch { alegeri = []; }
  return {
    la: (rulareaCazului && rulareaCazului.la) || (t && sir(t.campuri.actualizata)) || caz.campuri.deschisLa,
    rezultat: rulareaCazului ? rulareaCazului.rezultat : t && t.stare === 'incheiata' ? (t.campuri.rezultat === 'nereusita' ? 'esuata' : 'reusita') : null,
    rezumat: rezumat || null,
    text: text || null,
    agenda: agenda(text),
    task: t ? t.cheie : null,
    propuse: [...ale, ...revenite],
    alegeri,
  };
}

// ---------- Agenda zilei ----------

// Întâlnirile din rezultatul de dimineață: fiecare pe rândul ei, cu ora la început („- 10:00–11:00 · Apel cu contabila
// · cu Ana”, cum o scrie șablonul „dimineața”). Când pagina are partea `## Agenda zilei`, doar din ea.
// → [{ ora, titlu }], în ordinea din text.
function agenda(text) {
  const r = [];
  for (const l of String(parte(text, 'Agenda') ?? text ?? '').split(/\r?\n/)) {
    const m = /^\s*(?:[-*]\s*)?(?:\*\*)?(\d{1,2}[:.]\d{2})(?:\s*[–-]\s*(\d{1,2}[:.]\d{2}))?(?:\*\*)?\s*[:·,–-]?\s*(.+?)\s*$/.exec(l);
    if (m && m[3]) r.push({ ora: `${m[1].replace('.', ':')}${m[2] ? `–${m[2].replace('.', ':')}` : ''}`, titlu: curat(m[3]) });
  }
  return r;
}

module.exports = { pozaRolului, POZA_MAX, cand, cadentaScurt, caietul, dataDin, noteDinText, mersulOnboardingului, pauzaOnboardingului, propunereaOnboardingului, costul, parte, propuse, paginaCazului, paginaDinFolder, cheiePropus, CHEIE_PROPUS, propunerea, propunereaDeAcum, ultimulRezultat, agenda };
