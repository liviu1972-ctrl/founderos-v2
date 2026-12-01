'use strict';
// Cel mai apropiat responsabil al unui element (metodologia 1.3, §2 și §9; docs/memoria-organizatiei.md §4): omul
// care răspunde de el, cu urcare când responsabilul lipsește, până la responsabilul organizației (`responsabil` din
// `loc.yaml`); unde nici acela nu e scris, administratorul agenților (`admin_agenti`). Programul îl socotește, nu-l
// scrie nicăieri. Ierarhia, de jos în sus:
//
//   activitate → subprocesul ei (dacă e într-unul) → proces → macroproces → organizație
//   caz → procesul lui → …                     subproces → proces → …
//   livrabil → proiect → strategie → organizație
//   rol → organizație (o observație despre meseria unui rol merge la titular, fără el la responsabilul organizației)
//   obiect → procesul care îl face (primul) → …; fără el, organizație
//
// Activitatea și cazul nu au responsabil al lor aici: de ele răspunde procesul (tabelul din §9). Un `rol:<id>`
// înseamnă titularii lui; un rol fără titular e ca un responsabil care lipsește. Un om care nu mai e membru al locului
// (nu e în `membri.yaml`) e și el ca unul care lipsește. Într-o organizație cu un singur om, el răspunde de toate.

const path = require('path');
const model = require('./model');
const { ID, ID_CAZ, dateLoc, citesteYaml, felulLocului } = require('./structura');

const id = ID.source.slice(1, -1);
const CAZ = new RegExp(`^(${id})-(?:\\d{8}-[a-z0-9]{8}|\\d{4}-\\d{2}-\\d{2}(?:t\\d{2})?)$`);
// Ce poate fi un element: aceleași forme ca `despre` din Jurnal, plus organizația.
// Obiectul (metodologia 1.4, §3a) urcă la procesul care îl face (primul), altfel la organizație.
const ELEMENT = new RegExp(`^(?:organizatie|(?:proces|macroproces|strategie|proiect|rol|obiect):${id}|(?:activitate|subproces|livrabil):${id}/${id}|caz:${ID_CAZ.source.slice(1, -1)})$`);

const text = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());
const incearca = (fn) => { try { return fn(); } catch { return null; } };

// Membrii locului, cu nivelul lor, în ordinea din `membri.yaml`.
function membrii(loc) {
  const m = citesteYaml(path.join(loc, 'membri.yaml')).membri;
  return (Array.isArray(m) ? m : []).filter((x) => x && ID.test(String(x.id))).map((x) => ({ id: String(x.id), nivel: text(x.nivel) }));
}

// `null`, `''`, `organizatie` sau `founderos` (o observație despre program, 30 nov.) → organizația; altfel forma
// scrisă, dacă e una cunoscută.
function element(despre) {
  const d = text(despre);
  if (!d || d === 'organizatie' || d === 'founderos') return 'organizatie';
  return ELEMENT.test(d) ? d : null;
}

// Un pas al urcării: ce responsabil e scris la element și care e elementul de deasupra.
function pas(loc, el) {
  const [tip, rest] = [el.split(':')[0], el.slice(el.indexOf(':') + 1)];
  const [a, b] = rest.split('/');
  switch (tip) {
    case 'organizatie': return { scris: model.responsabilOrganizatie(loc), sus: null };
    case 'macroproces': {
      const m = model.macroprocese(loc).find((x) => x.id === rest);
      return { scris: m ? m.responsabil : null, sus: 'organizatie' };
    }
    case 'proces': {
      const p = incearca(() => model.proces(loc, rest));
      return { scris: p ? p.responsabil : null, sus: p && p.macroproces && p.grup !== 'founderos' ? `macroproces:${p.macroproces}` : 'organizatie' };
    }
    case 'subproces': {
      const p = incearca(() => model.proces(loc, a));
      const s = p ? p.subprocese.find((x) => x.id === b) : null;
      // la subproces, responsabilul e un rol, scris doar cu id-ul lui (diagrama, 17 nov.)
      const r = s ? text(s.responsabil) : null;
      return { scris: r && ID.test(r) ? `rol:${r}` : r, sus: `proces:${a}` };
    }
    case 'activitate': {
      const p = incearca(() => model.proces(loc, a));
      const s = p ? p.subprocese.find((x) => x.id && x.activitati.includes(b)) : null;
      return { scris: null, sus: s ? `subproces:${a}/${s.id}` : `proces:${a}` };
    }
    case 'caz': {
      const m = CAZ.exec(rest);
      return { scris: null, sus: m ? `proces:${m[1]}` : 'organizatie' };
    }
    case 'strategie': {
      const s = model.strategii(loc).find((x) => x.id === rest);
      return { scris: s ? s.responsabil : null, sus: 'organizatie' };
    }
    case 'proiect': {
      const p = incearca(() => model.proiect(loc, rest));
      return { scris: p ? p.responsabil : null, sus: p && p.strategie && ID.test(p.strategie) ? `strategie:${p.strategie}` : 'organizatie' };
    }
    case 'livrabil': {
      const l = incearca(() => model.livrabil(loc, a, b));
      return { scris: l ? l.responsabil : null, sus: `proiect:${a}` };
    }
    case 'rol': return { scris: `rol:${rest}`, sus: 'organizatie' };
    // sensul obiectului e al responsabilului procesului care îl face; nescris la obiect (metodologia 1.4, §3a)
    case 'obiect': {
      const p = incearca(() => require('./obiecte').procesulObiectului(loc, rest));
      return { scris: null, sus: p ? `proces:${p}` : 'organizatie' };
    }
    default: return { scris: null, sus: 'organizatie' };
  }
}

// Ce e scris → oamenii. `om:<id>` și `asistent:<id>` (asistentul personal al omului: v1, „o continuă”) sunt omul;
// `rol:<id>` sunt titularii rolului. Un om care nu e membru al locului nu răspunde (când locul își are membrii scriși).
function oamenii(loc, scris, membri) {
  const s = text(scris);
  if (!s) return null;
  const eMembru = (om) => !membri.length || membri.some((m) => m.id === om);
  const m = /^(om|asistent|rol):([a-z0-9][a-z0-9-]{0,63})$/.exec(s);
  if (!m) return null;
  if (m[1] === 'rol') {
    const t = model.titulari(loc, m[2]).filter(eMembru);
    return t.length ? { om: t[0], oameni: t, rol: m[2] } : null;
  }
  return eMembru(m[2]) ? { om: m[2], oameni: [m[2]], rol: null } : null;
}

// Organizația fără responsabil scris: administratorul agenților, apoi primul administrator din `membri.yaml`, apoi
// primul membru. Locul personal e al omului lui.
function laOrganizatie(loc, membri) {
  const admin = text(dateLoc(loc).admin_agenti);
  const eMembru = (om) => !membri.length || membri.some((m) => m.id === om);
  if (felulLocului(loc) === 'personal') {
    const om = (membri[0] || {}).id || admin;
    return om ? { om, oameni: [om], rol: null, din: 'membru' } : null;
  }
  if (admin && ID.test(admin) && eMembru(admin)) return { om: admin, oameni: [admin], rol: null, din: 'admin_agenti' };
  const a = membri.find((m) => m.nivel === 'admin') || membri[0];
  return a ? { om: a.id, oameni: [a.id], rol: null, din: a.nivel === 'admin' ? 'admin' : 'membru' } : null;
}

// Elementele de la `despre` în sus, până la organizație: lant(loc, 'activitate:ofertare/calcul-pret') →
// ['activitate:ofertare/calcul-pret', 'proces:ofertare', 'macroproces:flux-de-valoare', 'organizatie'].
function lant(loc, despre) {
  const out = [];
  for (let el = element(despre) || 'organizatie'; el && !out.includes(el) && out.length < 12; el = pas(loc, el).sus) out.push(el);
  if (out[out.length - 1] !== 'organizatie') out.push('organizatie');
  return out;
}

// Rezultatul: { om, oameni, rol, la, scris, din, urcat, singur }.
//   om: cine răspunde (primul titular, la un rol); oameni: toți (titularii rolului); rol: rolul prin care răspunde, sau null;
//   la: elementul la care s-a găsit (`proces:ofertare`, `organizatie`); scris: ce scrie acolo (`rol:vanzari`), sau null
//   la organizația fără responsabil; din: `responsabil` | `admin_agenti` | `admin` | `membru`; urcat: n-a răspuns chiar
//   elementul cerut; singur: organizația are un singur om (el răspunde de toate, deci regula se scrie pe loc).
// `om` e null doar într-un loc fără niciun om scris.
function responsabil(loc, despre) {
  return cine(loc, despre).seOcupa;
}

// Cel mai apropiat responsabil se ocupă; cei de deasupra văd (metodologia, §9): { seOcupa, vad: [{ la, om, oameni, rol }] }.
// `vad` are responsabilii scriși ai elementelor de deasupra și pe al organizației, fiecare om o singură dată.
function cine(loc, despre) {
  const membri = membrii(loc);
  const singur = membri.length === 1 ? membri[0].id : null;
  const elemente = lant(loc, despre);
  let seOcupa = null;
  const vad = [];
  const vazuti = new Set();
  for (const el of elemente) {
    const { scris } = pas(loc, el);
    let r = oamenii(loc, scris, membri);
    if (r) r = { ...r, la: el, scris, din: 'responsabil' };
    else if (el === 'organizatie') { const o = laOrganizatie(loc, membri); r = o ? { ...o, la: el, scris: null } : null; }
    if (!r) continue;
    if (!seOcupa) {
      seOcupa = r;
      r.oameni.forEach((x) => vazuti.add(x));
      continue;
    }
    const noi = r.oameni.filter((x) => !vazuti.has(x));
    noi.forEach((x) => vazuti.add(x));
    if (noi.length) vad.push({ la: r.la, om: noi[0], oameni: noi, rol: r.rol });
  }
  if (!seOcupa) seOcupa = { om: null, oameni: [], rol: null, la: 'organizatie', scris: null, din: null };
  seOcupa.urcat = seOcupa.la !== elemente[0];
  seOcupa.singur = Boolean(singur);
  if (singur) { seOcupa.om = singur; seOcupa.oameni = [singur]; }
  return { seOcupa, vad: singur ? [] : vad };
}

// Răspunde `om` de element? (el se ocupă, ca om sau ca unul din titularii rolului)
const raspunde = (loc, despre, om) => cine(loc, despre).seOcupa.oameni.includes(om);

module.exports = { responsabil, cine, lant, raspunde, element, ELEMENT };
