// esantion (analiza vocii; preluat din v1, tools/esantion.js; schimbată doar folosirea): alege ferestrele de timp din care se citesc textele omului, pe benzi de
// vechime cu densitate descrescătoare, aleator și reproductibil (aceeași sămânță dă același eșantion).
// Nu citește nimic: produce doar planul (benzile, ferestrele, interogările). Citirea o face rolul cu acces la sursă.
// Folosire, din locul personal:
//   node voce.js plan --de-la AAAA-LL-ZZ [--pana-la AAAA-LL-ZZ] [--samanta <text>]
//        [--fereastra <zile>] [--rezerva <0..1>] [--interogare "<șablon cu {dupa} și {inainte}>"] [--fara-filtru]
//        [--categorii "clienti-noi,clienti-vechi,furnizori,..."] [--calup N] [--scara <x>] [--json]
//   --de-la      data celui mai vechi text disponibil (de exemplu, primul email trimis)
//   --pana-la    implicit: azi
//   --samanta    implicit: „voce”; noteaz-o în jurnal, ca eșantionul să se poată reface identic
//   --fereastra  câte zile acoperă o fereastră (implicit 7): din fiecare fereastră se ia cel mult un text
//   --rezerva    ferestre în plus pe bandă, pentru cele goale sau pentru echilibrul pe categorii (implicit 0,3)
//   --interogare implicit, Gmail: "in:sent after:{dupa} before:{inainte}" plus filtrul de redirecționări
//   --fara-filtru  fără filtrul de redirecționări din interogare
//   --categorii  categoriile de destinatari (confirmate la R0); fiecare punct primește o categorie țintă,
//                împărțite egal, ca eșantionul să fie echilibrat și pe destinatari
//   --calup N    1 (implicit): eșantionul de bază (200–260 de texte, după vechime); N ≥ 2: un calup de 50 în plus,
//                cu aceleași proporții între benzi, fără ferestrele folosite deja, până la cel mult 400 în total
//   --scara      înmulțește toate cotele calupului de bază (implicit 1); de exemplu 0,5 după un pilot de cost
'use strict';

// Benzile implicite: recentul are densitate mare (vocea de acum), vechiul densitate mică (ce e stabil).
// [de la, până la) în luni față de --pana-la; `pe_an` se aplică fiecărui an din intervalul benzii.
const BENZI = [
  { id: '0-3 luni', de: 0, pana: 3, n: 50 },
  { id: '3-12 luni', de: 3, pana: 12, n: 55 },
  { id: 'anul 2', de: 12, pana: 24, n: 45 },
  { id: 'anul 3', de: 24, pana: 36, n: 30 },
  { id: 'anul 4', de: 36, pana: 48, n: 20 },
  { id: 'anii 5-10', de: 48, pana: 120, pe_an: 10 },
  { id: 'peste 10 ani', de: 120, pana: Infinity, pe_an: 5 },
];

const CALUP = 50; // câte texte are un calup de extindere
const MAXIM = 400; // plafonul total, baza plus calupurile
const TOKENI_PE_EMAIL = 8000; // măsurat real la un onboarding (≈320.000 de tokeni la 41 de emailuri)
const FILTRU = ' -subject:(fwd OR fw OR forwarded OR redirecționat OR redirectionat)';
const INTEROGARE = 'in:sent after:{dupa} before:{inainte}';

const ZI = 86400000;

function data(text, nume) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text))) throw new Error(`${nume}: data trebuie să fie AAAA-LL-ZZ, nu „${text}”`);
  const d = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`${nume}: dată invalidă „${text}”`);
  return d;
}

const iso = (d) => d.toISOString().slice(0, 10);
const gmail = (d) => iso(d).replace(/-/g, '/');

function minusLuni(d, luni) {
  const r = new Date(d.getTime());
  r.setUTCMonth(r.getUTCMonth() - luni);
  return r;
}

// PRNG determinist: FNV-1a pe text, apoi mulberry32. Aceeași sămânță și aceeași bandă dau aceleași date.
function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function aleator(samanta) {
  let a = hash(samanta);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Geometria unei benzi pentru intervalul cerut: null dacă banda nu are zile.
function geometrie(b, deLa, panaLa) {
  const sfarsit = minusLuni(panaLa, b.de);
  if (sfarsit <= deLa) return null;
  const teoretic = b.pana === Infinity ? deLa : minusLuni(panaLa, b.pana);
  const inceput = teoretic > deLa ? teoretic : deLa;
  const zile = (sfarsit - inceput) / ZI;
  if (zile < 1) return null;
  // Cota: pe an, după zilele acoperite; sau fixă pe bandă, proporțional cu partea acoperită dacă --de-la o taie.
  const parte = b.pe_an ? b.pe_an * (zile / 365.25) : b.n * (zile / ((sfarsit - teoretic) / ZI));
  return { b, sfarsit, inceput, zile, parte };
}

function cote(deLa, panaLa, scara = 1) {
  const g = [];
  for (const b of BENZI) {
    const x = geometrie(b, deLa, panaLa);
    if (x) g.push({ ...x, n: Math.max(1, Math.round(scara * x.parte)) });
  }
  return g;
}

// Împarte `total` pe benzi, proporțional cu cotele de bază (restul cel mai mare).
function proportional(g, total) {
  const suma = g.reduce((s, x) => s + x.parte, 0);
  const brut = g.map((x) => (x.parte / suma) * total);
  const n = brut.map(Math.floor);
  let lipsa = total - n.reduce((s, v) => s + v, 0);
  const ordine = brut.map((v, i) => [v - Math.floor(v), i]).sort((x, y) => y[0] - x[0] || x[1] - y[1]);
  for (const [, i] of ordine) {
    if (lipsa <= 0) break;
    n[i] += 1;
    lipsa -= 1;
  }
  return n;
}

function ferestre(x, n, extra, samanta, fereastra, interogare, folosite) {
  const rnd = aleator(samanta);
  const loc = Math.max(0, x.zile - fereastra);
  const puncte = [];
  for (let i = 0; i < n + extra; i++) {
    let zi = Math.floor(rnd() * (loc + 1));
    for (let incercare = 0; incercare < 60 && folosite.has(zi); incercare++) zi = Math.floor(rnd() * (loc + 1));
    folosite.add(zi);
    const start = new Date(x.inceput.getTime() + zi * ZI);
    const stop = new Date(Math.min(start.getTime() + fereastra * ZI, x.sfarsit.getTime()));
    puncte.push({ dupa: iso(start), inainte: iso(stop), rezerva: i >= n, interogare: interogare.replace('{dupa}', gmail(start)).replace('{inainte}', gmail(stop)) });
  }
  puncte.sort((p, q) => (p.rezerva - q.rezerva) || q.dupa.localeCompare(p.dupa));
  return puncte;
}

// Categorii țintă: un pachet amestecat (cu sămânța), refăcut când se golește; fiecare categorie apare aproape la
// fel de des, în toate benzile. Rezervele primesc și ele, ca o rezervă să poată înlocui un text din aceeași categorie.
function imparte(categorii, benzi, samanta) {
  if (!categorii || !categorii.length) return;
  const rnd = aleator(`${samanta}|categorii`);
  let pachet = [];
  const trage = () => {
    if (!pachet.length) {
      pachet = categorii.slice();
      for (let i = pachet.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [pachet[i], pachet[j]] = [pachet[j], pachet[i]];
      }
    }
    return pachet.pop();
  };
  for (const b of benzi) for (const p of b.puncte.filter((q) => !q.rezerva)) p.categorie = trage();
  for (const b of benzi) for (const p of b.puncte.filter((q) => q.rezerva)) p.categorie = trage();
}

function planifica({ deLa, panaLa, samanta = 'voce', fereastra = 7, rezerva = 0.3, scara = 1, calup = 1, categorii = null, interogare = INTEROGARE, filtru = true }) {
  if (deLa >= panaLa) throw new Error('--de-la trebuie să fie înainte de --pana-la');
  if (!Number.isInteger(calup) || calup < 1) throw new Error('--calup trebuie să fie un număr întreg ≥ 1');
  const sablon = filtru && !/-subject:/.test(interogare) ? interogare + FILTRU : interogare;
  const baza = cote(deLa, panaLa, scara);
  const totalBaza = baza.reduce((s, x) => s + x.n, 0);
  const folosite = new Map(baza.map((x) => [x.b.id, new Set()]));
  const construieste = (nr, cotaPeBanda) => {
    const rezultat = [];
    baza.forEach((x, i) => {
      const n = cotaPeBanda[i];
      if (n <= 0) return;
      const extra = Math.ceil(n * rezerva);
      const sam = nr === 1 ? `${samanta}|${x.b.id}` : `${samanta}|${x.b.id}|calup${nr}`;
      const puncte = ferestre(x, n, extra, sam, fereastra, sablon, folosite.get(x.b.id));
      rezultat.push({ id: x.b.id, de_la: iso(x.inceput), pana_la: iso(x.sfarsit), cota: n, rezerva: extra, puncte });
    });
    return rezultat;
  };
  // Calupurile se calculează în ordine, ca ferestrele lor să nu se repete; se întoarce ultimul.
  let cumulat = totalBaza;
  let benzi = construieste(1, baza.map((x) => x.n));
  for (let nr = 2; nr <= calup; nr++) {
    const loc = Math.min(CALUP, MAXIM - cumulat);
    if (loc <= 0) throw new Error(`calupul ${nr}: s-a atins plafonul de ${MAXIM} de texte (${cumulat}); dacă profilul nu e stabil nici acum, te oprești aici și spui omului`);
    benzi = construieste(nr, proportional(baza, loc));
    cumulat += loc;
  }
  imparte(categorii, benzi, `${samanta}|${calup}`);
  const total = benzi.reduce((s, b) => s + b.cota, 0);
  return {
    samanta, fereastra, scara, calup, de_la: iso(deLa), pana_la: iso(panaLa), total, cumulat, plafon: MAXIM,
    categorii: categorii || [], cost_estimat_tokeni: total * TOKENI_PE_EMAIL, tokeni_pe_email: TOKENI_PE_EMAIL, benzi,
  };
}

// Banda unei date (AAAA-LL-ZZ) față de --pana-la: pentru textele care nu vin din eșantion (de exemplu, un export de chat).
function bandaPentru(zi, panaLa) {
  const d = data(zi, 'data');
  for (const b of BENZI) {
    if (d < minusLuni(panaLa, b.de) && (b.pana === Infinity || d >= minusLuni(panaLa, b.pana))) return b.id;
  }
  return BENZI[0].id;
}

// Un text care nu e al omului sau nu are conținut propriu intră în rezervă. Întoarce motivul sau null.
function motivRezerva(text) {
  const t = String(text || '');
  if (/^\s*(fwd?|fw|redirec[tț]ionat)\s*:/i.test(t) || /-{3,}\s*(forwarded message|mesaj redirec[tț]ionat)|begin forwarded message/i.test(t)) return 'redirecționat';
  if (/no-?reply|do not reply|nu răspundeți la acest mesaj|nu raspundeti la acest mesaj|unsubscribe|dezabonare/i.test(t)) return 'generat automat';
  const propriu = t.split(/\r?\n/).filter((l) => !/^\s*>/.test(l)).join(' ');
  const faraLinkuri = propriu.replace(/https?:\/\/\S+|www\.\S+/gi, ' ').trim();
  const cuvinte = faraLinkuri.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (propriu.trim() && cuvinte.length === 0) return 'doar link';
  if (cuvinte.length < 5) return 'sub 5 cuvinte';
  return null;
}

// Parolele găsite în clar: se semnalează (linia și tipul), niciodată valoarea. Omul le schimbă.
function semnaleazaParole(text) {
  const rezultate = [];
  String(text || '').split(/\r?\n/).forEach((linie, i) => {
    if (/\b(parola|parolă|password|passwd|pwd|pass|pin|cod de acces)\b\s*[:=-]\s*\S+/i.test(linie)) rezultate.push({ linie: i + 1, tip: 'parolă în clar' });
  });
  return rezultate;
}

function argumente(argv) {
  const opt = { panaLa: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`), json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      if (i + 1 >= argv.length) throw new Error(`${a}: lipsește valoarea`);
      return argv[++i];
    };
    if (a === '--de-la') opt.deLa = data(val(), a);
    else if (a === '--pana-la') opt.panaLa = data(val(), a);
    else if (a === '--samanta') opt.samanta = val();
    else if (a === '--fereastra') opt.fereastra = Number(val());
    else if (a === '--rezerva') opt.rezerva = Number(val());
    else if (a === '--interogare') opt.interogare = val();
    else if (a === '--fara-filtru') opt.filtru = false;
    else if (a === '--categorii') opt.categorii = val().split(',').map((c) => c.trim()).filter(Boolean);
    else if (a === '--calup') opt.calup = Number(val());
    else if (a === '--scara') opt.scara = Number(val());
    else if (a === '--json') opt.json = true;
    else throw new Error(`argument necunoscut: ${a}`);
  }
  if (!opt.deLa) throw new Error('lipsește --de-la AAAA-LL-ZZ (data celui mai vechi text disponibil)');
  if (!(opt.fereastra >= 1)) opt.fereastra = 7;
  if (!(opt.rezerva >= 0 && opt.rezerva <= 1)) opt.rezerva = 0.3;
  if (opt.scara !== undefined && !(opt.scara > 0)) throw new Error('--scara trebuie să fie un număr pozitiv');
  return opt;
}

// `oameni`: cota pe oameni a vocii pe oameni (`nucleu/voce-oameni.js`, `pentruPlan`), când sunt aleși; se adaugă planului.
function main(argv, { oameni = null } = {}) {
  const opt = argumente(argv);
  const plan = planifica(opt);
  if (oameni && oameni.length) plan.oameni = oameni;
  if (opt.json) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
    return;
  }
  if (plan.oameni) {
    console.log(`Pe oameni (vocea pe oameni): până la ${plan.oameni[0].cota} emailuri recente ale omului către fiecare, cele mai noi întâi; doar cele în care e singurul din „Către” contează.`);
    for (const o of plan.oameni) console.log(`  ${o.nume}${o.rezerva ? ' (rezervă)' : ''}: ${o.interogare}`);
  }
  const ce = plan.calup === 1 ? 'eșantionul de bază' : `calupul ${plan.calup} (cumulat ${plan.cumulat} din cel mult ${plan.plafon})`;
  console.log(`Eșantionul: ${plan.de_la} → ${plan.pana_la}, sămânța „${plan.samanta}”, scara ${plan.scara}, ferestre de ${plan.fereastra} zile; ${ce}: ${plan.total} texte, plus rezervele.`);
  for (const b of plan.benzi) console.log(`  ${b.id.padEnd(13)} ${b.de_la} → ${b.pana_la}: ${String(b.cota).padStart(3)} + ${b.rezerva} rezervă`);
  console.log(`Cost estimat: ~${plan.cost_estimat_tokeni.toLocaleString('ro-RO')} de tokeni (~${plan.tokeni_pe_email} pe email, măsurat real); pilotul de 10 texte îl confirmă înainte.`);
}

module.exports = { main, planifica, bandaPentru, motivRezerva, semnaleazaParole, BENZI, CALUP, MAXIM, TOKENI_PE_EMAIL, aleator };
